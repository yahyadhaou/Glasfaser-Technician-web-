/**
 * Completion report: pure domain logic, no React, no HTTP. Unit-tested in model.test.ts.
 *
 * - There are no order types. The first step is the result ("Herstellen Connect FTTH mit NE4", …);
 *   the chosen result's template decides which questions follow (required / optional / off).
 * - The draft is what the form edits: strings for number inputs, null for "not answered yet".
 * - validateStep() says what blocks the "Next" button; toCompletionRequest() builds the API body.
 * The server checks the same rules again (it is the authority); this is for fast feedback.
 */
import type { CatalogItem, CompletionRequest, QuestionMode, ReportQuestion } from '@glasfaser/contracts';
import type { z } from 'zod';
import type { EvidenceRef } from '@/features/evidence/useEvidence';
import { emptyLocation, isAnswered, toLocationFields, type LocationAnswer } from '@/features/location/model';

export type Question = z.infer<typeof ReportQuestion>;
export type Mode = z.infer<typeof QuestionMode>;
export type Questions = Partial<Record<Question, Mode>>;
export type CompletionBody = z.infer<typeof CompletionRequest>;
export type Catalog = z.infer<typeof CatalogItem>[];
/** A possible result of the job, with the questions that follow it. */
export type ResultOption = z.infer<typeof CatalogItem> & { questions: Questions };

/** Wizard order: on-site work first, paperwork last, the summary at the end. */
export const QUESTION_ORDER: Question[] = ['gfta', 'splice', 'collectionPoint', 'ont', 'material', 'rework', 'signature'];
export type Step = 'result' | Question | 'summary';

export type Draft = {
  /** Chosen result position (result_done); null until picked. */
  resultRef: string | null;
  gfta: { done: boolean | null; count: string; locations: string[] };
  splice: { done: boolean | null; count: string; minutes: string };
  collectionPoint: { done: boolean | null; location: string };
  ont: { done: boolean | null; serial: string };
  /** Price list positions: quantity as typed, keyed by article reference. Plus free material rows. */
  material: { positions: Record<string, string>; other: { name: string; quantity: string }[] };
  rework: { needed: boolean | null; reason: string };
  signature: { name: string; evidenceLocalId: string | null };
  remarks: string;
  evidence: EvidenceRef[];
  /** Shared on the last screen of every report. */
  location: LocationAnswer;
};

export const emptyDraft = (plannedGfta: number, customerName: string): Draft => ({
  resultRef: null,
  gfta: { done: null, count: String(plannedGfta || 1), locations: [] },
  splice: { done: null, count: '', minutes: '' },
  collectionPoint: { done: null, location: '' },
  ont: { done: null, serial: '' },
  material: { positions: {}, other: [] },
  rework: { needed: null, reason: '' },
  signature: { name: customerName, evidenceLocalId: null },
  remarks: '',
  evidence: [],
  location: emptyLocation(),
});

export const buildSteps = (q: Questions): Step[] => ['result', ...QUESTION_ORDER.filter((x) => (q[x] ?? 'off') !== 'off'), 'summary'];

/** Questions of the chosen result; none until a result is picked. */
export const questionsFor = (results: ResultOption[], ref: string | null): Questions =>
  results.find((r) => r.ref === ref && r.kind === 'result_done')?.questions ?? {};

/** "−24,9", "-24.9", " -24,90 " → -24.9. Accepts the German comma and the typographic minus. */
export function parseDecimal(raw: string): number | null {
  const s = raw.trim().replace(/[\u2212\u2012\u2013]/g, '-').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}
const parseInt0 = (raw: string): number | null => (/^\d+$/.test(raw.trim()) ? Number(raw.trim()) : null);

/** Booked quantity of a position: empty or 0 means "not booked". */
const qty = (raw: string | undefined) => {
  const v = parseDecimal(raw ?? '');
  return v !== null && v > 0 ? v : null;
};
/** Positions with a quantity > 0, in catalogue order. */
export const bookedPositions = (d: Draft, catalog: Catalog) =>
  catalog.flatMap((item) => {
    const q = qty(d.material.positions[item.ref]);
    return q === null ? [] : [{ item, quantity: q }];
  });
const otherRows = (d: Draft) => d.material.other.filter((m) => m.name.trim() || m.quantity.trim());

/** Error keys per field, translated under tw.wizard.err.* */
export type StepErrors = Record<string, string>;

/** Answer state: an optional question the technician left untouched is "skipped", not invalid. */
const skipped = (step: Question, d: Draft): boolean => {
  switch (step) {
    case 'gfta': return d.gfta.done === null;
    case 'splice': return d.splice.done === null;
    case 'collectionPoint': return d.collectionPoint.done === null;
    case 'ont': return d.ont.done === null;
    case 'rework': return d.rework.needed === null;
    case 'material': return Object.values(d.material.positions).every((v) => !v.trim()) && otherRows(d).length === 0;
    case 'signature': return !d.signature.evidenceLocalId;
  }
};

/**
 * What blocks "Next". Photos never block (decision of 24 Dec 2026): they are optional evidence,
 * and the office review flags missing ones. Only uploads still running hold back the final send.
 */
export function validateStep(step: Step, d: Draft, q: Questions, catalog: Catalog = []): StepErrors {
  if (step === 'summary') {
    return {
      ...(d.evidence.some((e) => e.status === 'uploading') ? { evidence: 'uploading' } : {}),
      ...(isAnswered(d.location) ? {} : { location: 'location' }),
    };
  }
  if (step === 'result') return d.resultRef ? {} : { result: 'chooseResult' };
  const mode = q[step] ?? 'off';
  if (mode === 'off') return {};
  if (skipped(step, d)) return mode === 'required' ? { answer: 'required' } : {};

  const e: StepErrors = {};
  switch (step) {
    case 'gfta':
      if (d.gfta.done) {
        const n = parseInt0(d.gfta.count);
        if (n === null || n < 1 || n > 50) e.count = 'count';
        else {
          if (d.gfta.locations.slice(0, n).some((l) => !l?.trim()) || d.gfta.locations.length < n) e.locations = 'locations';
        }
      }
      break;
    case 'splice':
      if (d.splice.done) {
        const c = parseInt0(d.splice.count);
        const m = parseInt0(d.splice.minutes);
        if (c === null || c < 1) e.count = 'count';
        if (m === null || m < 1 || m > 1440) e.minutes = 'minutes';
      }
      break;
    case 'collectionPoint':
      if (d.collectionPoint.done) {
        if (!d.collectionPoint.location.trim()) e.location = 'required';
      }
      break;
    case 'ont':
      if (d.ont.done && !/^[A-Za-z0-9-]{6,60}$/.test(d.ont.serial.trim())) e.serial = 'serial';
      break;
    case 'material':
      for (const item of catalog) {
        const raw = (d.material.positions[item.ref] ?? '').trim();
        if (!raw) continue;
        const v = parseDecimal(raw);
        if (v === null || v < 0 || v > 10_000) e[`pos.${item.ref}`] = 'number';
        else if (item.unit !== 'm' && item.unit !== 'hour' && !Number.isInteger(v)) e[`pos.${item.ref}`] = 'wholeNumber';
      }
      d.material.other.forEach((m, i) => {
        const any = m.name.trim() || m.quantity.trim();
        if (any && (!m.name.trim() || !m.quantity.trim())) e[`material.${i}`] = 'materialRow';
      });
      break;
    case 'rework':
      if (d.rework.needed && !d.rework.reason.trim()) e.reason = 'required';
      break;
    case 'signature':
      if (!d.signature.name.trim()) e.name = 'required';
      break;
  }
  return e;
}

/** Builds the POST /completion body. Questions that are off, or optional and skipped, are sent as null. */
export function toCompletionRequest(d: Draft, q: Questions, expectedVersion: number, catalog: Catalog = []): CompletionBody {
  const on = (x: Question) => (q[x] ?? 'off') !== 'off' && !skipped(x, d);
  const gftaCount = parseInt0(d.gfta.count) ?? 0;
  const signatureId = d.evidence.find((e) => e.localId === d.signature.evidenceLocalId)?.evidenceId ?? null;
  return {
    expectedVersion,
    resultRef: d.resultRef ?? '',
    answers: {
      gfta: on('gfta') ? { done: !!d.gfta.done, count: d.gfta.done ? gftaCount : 0, locations: d.gfta.done ? d.gfta.locations.slice(0, gftaCount).map((l) => l.trim()) : [] } : null,
      splice: on('splice') ? { done: !!d.splice.done, count: d.splice.done ? parseInt0(d.splice.count) ?? 0 : 0, minutes: d.splice.done ? parseInt0(d.splice.minutes) ?? 0 : 0 } : null,
      collectionPoint: on('collectionPoint') ? { done: !!d.collectionPoint.done, location: d.collectionPoint.done ? d.collectionPoint.location.trim() : null } : null,
      ont: on('ont') ? { done: !!d.ont.done, serial: d.ont.done ? d.ont.serial.trim() : null } : null,
      material: on('material')
        ? {
            positions: bookedPositions(d, catalog).map((p) => ({ ref: p.item.ref, quantity: p.quantity })),
            other: otherRows(d).map((m) => ({ name: m.name.trim(), quantity: m.quantity.trim() })),
          }
        : null,
      rework: on('rework') ? { needed: !!d.rework.needed, reason: d.rework.needed ? d.rework.reason.trim() : null } : null,
      signature: on('signature') && signatureId ? { name: d.signature.name.trim(), evidenceId: signatureId } : null,
      remarks: d.remarks.trim() || null,
    },
    evidenceIds: d.evidence.filter((e) => e.status === 'done' && e.evidenceId !== null).map((e) => e.evidenceId!),
    ...toLocationFields(d.location),
  };
}
