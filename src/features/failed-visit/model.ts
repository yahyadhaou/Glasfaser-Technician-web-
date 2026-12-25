import type { FailReason, FailedVisitRequest } from '@glasfaser/contracts';
import type { z } from 'zod';
import type { EvidenceRef } from '@/features/evidence/useEvidence';
import { isAnswered, toLocationFields, type LocationAnswer } from '@/features/location/model';

export type Reason = z.infer<typeof FailReason>;
export type FailedVisitBody = z.infer<typeof FailedVisitRequest>;

/** The most frequent reasons, shown first and large: NE3 network fault, customer not reachable. */
export const MAIN_REASONS: Reason[] = ['ne3_fault', 'not_reachable'];

/** Phone reasons need logged call attempts and a screenshot of the call list as proof. */
export const PHONE_REASONS: Reason[] = ['not_met', 'not_reachable'];
export const needsCalls = (r: Reason | null) => r !== null && PHONE_REASONS.includes(r);

/** resultRef: which "nicht erledigt" position applies (e.g. 10060210 Connect Auftrag); it decides the pay. */
export type FailedVisitForm = { resultRef: string | null; reason: Reason | null; note: string; calls: string[]; evidence: EvidenceRef[]; location: LocationAnswer };

const done = (f: FailedVisitForm, g: EvidenceRef['group']) => f.evidence.filter((e) => e.group === g && e.status === 'done').length;

export function validate(f: FailedVisitForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.resultRef) e.result = 'result';
  if (!f.reason) e.reason = 'reason';
  if (f.note.trim().length < 3) e.note = 'note';
  // The shared position proves the visit. Without it, a reason and a site photo do.
  if (!isAnswered(f.location)) e.location = 'location';
  if (!f.location.position && done(f, 'site') < 1) e.site = 'sitePhoto';
  if (needsCalls(f.reason)) {
    if (f.calls.length < 1) e.calls = 'calls';
    if (done(f, 'callList') < 1) e.callList = 'callList';
  }
  if (f.evidence.some((x) => x.status === 'uploading')) e.uploading = 'uploading';
  return e;
}

export const toRequest = (f: FailedVisitForm, expectedVersion: number): FailedVisitBody => ({
  expectedVersion,
  resultRef: f.resultRef!,
  reason: f.reason!,
  note: f.note.trim(),
  callAttempts: needsCalls(f.reason) ? f.calls : [],
  evidenceIds: f.evidence.filter((x) => x.status === 'done' && x.evidenceId !== null).map((x) => x.evidenceId!),
  ...toLocationFields(f.location),
});
