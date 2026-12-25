/**
 * Mock database for the technician web (development only).
 *
 * It plays the backend: the shapes are the contract DTOs from @glasfaser/contracts, so what the
 * app receives here is exactly what the real API will send. Kept in localStorage so changes
 * survive a reload; re-seeded each new day and by POST /_mock/reset.
 *
 * NOTHING outside src/mocks may import this file (checked by `pnpm lint:boundaries`).
 */
import type { EvidenceGroup, MeDto, QuestionMode, ReportAnswers, ReportQuestion, TechJobDetail, VisitLocation, WorkOrderStatus } from '@glasfaser/contracts';
import type { z } from 'zod';

type Me = z.infer<typeof MeDto>;
type Job = z.infer<typeof TechJobDetail>;
type Status = z.infer<typeof WorkOrderStatus>;
type Question = z.infer<typeof ReportQuestion>;
type Mode = z.infer<typeof QuestionMode>;

export type MockUser = Me & { password: string; failedLogins: number; lockedUntil: string | null };
/** Server-side record of the job. `job` is the DTO; the rest is what the server keeps besides it. */
export type JobRecord = {
  job: Omit<Job, 'allowedTransitions' | 'canComplete' | 'canReportFailed'>;
  technicianId: number;
  report: z.infer<typeof ReportAnswers> | null;
  /** Reported result position (server-side; the office sees it with the client's price). */
  resultRef: string | null;
  /** Position shared at the end of the last visit, or the reason why there is none. */
  location: z.infer<typeof VisitLocation> | null;
  noLocationReason: string | null;
  history: { at: string; from: Status; to: Status; requestId: string }[];
};
export type EvidenceRecord = { id: number; jobId: number; group: z.infer<typeof EvidenceGroup>; fileName: string; status: 'pending' | 'uploaded'; size: number };

export type Db = {
  day: string;
  users: MockUser[];
  jobs: JobRecord[];
  evidence: EvidenceRecord[];
  nextEvidenceId: number;
  /** Idempotency-Key → stored response, like the idempotency_keys table (spec §11). */
  idempotency: Record<string, { status: number; body: unknown }>;
};

// Bump the version when the stored shape changes: an old copy is then re-seeded instead of loaded.
const KEY = 'glasfaser.tw.mock.db.v7';
const tenant = { id: 1, name: 'Glasfaser Montage GmbH', defaultLocale: 'de' as const };
// Test-only fixture password for every mock account (see README). Never a real credential.
const TEST_PASSWORD = 'Glasfaser-Test-2026';

const ALL: Question[] = ['gfta', 'splice', 'collectionPoint', 'ont', 'material', 'rework', 'signature'];
const tpl = (req: Question[], opt: Question[] = []): Record<Question, Mode> =>
  Object.fromEntries(ALL.map((q) => [q, req.includes(q) ? 'required' : opt.includes(q) ? 'optional' : 'off'])) as Record<Question, Mode>;

/**
 * Result positions with the questions that follow each (same as the office's report settings, v5).
 * There are no order types: every job offers all results; the technician reports which one it was.
 */
export const RESULTS = [
  { ref: '10060202', kind: 'result_done' as const, name: { de: 'Gf-TA Connect Only', en: 'GF-TA connect only' }, unit: 'pcs' as const,
    questions: tpl(['gfta', 'ont', 'signature'], ['material', 'rework']) },
  { ref: '10060220', kind: 'result_done' as const, name: { de: 'Herstellen Connect FTTH mit NE4', en: 'Connect FTTH incl. NE4' }, unit: 'pcs' as const,
    questions: tpl(['gfta', 'splice', 'ont', 'material', 'signature'], ['collectionPoint', 'rework']) },
  { ref: '10060221', kind: 'result_done' as const, name: { de: 'Herstellen BULK Connect FTTH mit NE4', en: 'BULK connect FTTH incl. NE4' }, unit: 'pcs' as const,
    questions: tpl(['splice', 'collectionPoint', 'material'], ['gfta', 'ont', 'rework', 'signature']) },
  { ref: '10060222', kind: 'result_failed' as const, name: { de: 'nicht erledigt – Connect BULK', en: 'Not done – connect BULK' }, unit: 'pcs' as const, questions: tpl([]) },
  { ref: '10060210', kind: 'result_failed' as const, name: { de: 'nicht erledigt – Connect Auftrag', en: 'Not done – connect order' }, unit: 'pcs' as const, questions: tpl([]) },
  { ref: '10060212', kind: 'result_failed' as const, name: { de: 'nicht erledigt – Abbruch GWV', en: 'Not done – cancelled (GWV)' }, unit: 'pcs' as const, questions: tpl([]) },
];

/**
 * Price list positions (Material & Leistungen). The real server sends technicians these fields only;
 * prices exist on the server and in the office API, never in this app.
 */
export const CATALOG = [
  { ref: '10060231', name: { de: 'Kleiner Decken-/Wanddurchbruch', en: 'Small ceiling/wall breakthrough' }, unit: 'pcs' as const, kind: 'service' as const },
  { ref: '10075530', name: { de: 'Metall-Rohr-/Kabelkanalnetzausbau', en: 'Metal conduit/cable duct installation' }, unit: 'm' as const, kind: 'service' as const },
  { ref: '10075520', name: { de: 'Kunststoff-Rohr-/Kabelkanalnetzausbau', en: 'Plastic conduit/cable duct installation' }, unit: 'm' as const, kind: 'service' as const },
  { ref: '10075542', name: { de: 'Gf-Kabel einziehen/einblasen u. verlegen', en: 'Pull in/blow in and lay fibre cable' }, unit: 'm' as const, kind: 'service' as const },
];

const both = (name: string) => ({ de: name, en: name });
const mduQuestions = tpl(['signature'], ['gfta', 'splice', 'collectionPoint', 'ont', 'material', 'rework']);
/**
 * A second client. Its own codes would name the company, so the server sends neutral ones. The app never says which client a job belongs to, and never
 * shows prices: the technician simply gets the results and services that fit this job.
 */
export const MDU_RESULTS = [
  { ref: 'POS-100', kind: 'result_done' as const, name: both('Standard Ausbau einer Wohn-/Geschäftseinheit'), unit: 'pcs' as const, questions: tpl(['gfta', 'splice', 'signature'], ['collectionPoint', 'ont', 'material', 'rework']) },
  { ref: 'POS-210', kind: 'result_done' as const, name: both('ONT Montage als Einzelmaßnahme'), unit: 'pcs' as const, questions: tpl(['ont', 'signature'], ['material', 'rework']) },
  { ref: 'POS-170', kind: 'result_done' as const, name: both('Individuallösung'), unit: 'lump' as const, questions: mduQuestions },
  { ref: 'POS-350', kind: 'result_failed' as const, name: both('Erstbegehung ohne künftigen NE4 Ausbau'), unit: 'pcs' as const, questions: tpl([]) },
];
export const MDU_CATALOG = [
  { ref: 'POS-110', name: both('Außenmontage/Fassadensteiger'), unit: 'pcs' as const, kind: 'service' as const },
  { ref: 'POS-120', name: both('Mehraufwand Kabellänge innerhalb der WE'), unit: 'm' as const, kind: 'service' as const },
  { ref: 'POS-130', name: both('Mehraufwand Raumhöhe'), unit: 'pcs' as const, kind: 'service' as const },
  { ref: 'POS-160', name: both('Denkmalschutz'), unit: 'pcs' as const, kind: 'service' as const },
  { ref: 'POS-180', name: both('Mehraufwand Brandschutzmaßnahmen'), unit: 'm' as const, kind: 'service' as const },
  { ref: 'POS-200', name: both('ONT Montage als Zusatzleistung'), unit: 'pcs' as const, kind: 'service' as const },
];

/** Today at hh:mm local time, as UTC ISO (the API speaks UTC; the UI shows local time). */
const at = (hh: number, mm = 0) => {
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

type Seed = {
  id: number;
  number: string;
  status: Status;
  from: [number, number];
  to: [number, number];
  customer: [string, string, string];
  /** street, house number, postcode, city, flat / position */
  address: [string, string, string, string, string?];
  kind?: 'mfh' | 'efh' | 'commercial';
  units?: number;
  plannedGfta?: number;
  collectionPoint?: string | null;
  homeId?: string;
  accessNote?: string | null;
  note?: string | null;
  priority?: 'normal' | 'high' | 'urgent';
  slaHours?: number;
  failedVisits?: number;
  docs?: string[];
  images?: string[];
  mdu?: boolean;
};

const seeds: Seed[] = [
  { id: 2101, number: 'WO-24117', status: 'completed', from: [7, 30], to: [9, 0], customer: ['Thomas', 'Albers', '0231 555 0117'], address: ['Märkische Str.', '60', '44141', 'Dortmund', '1. OG rechts'], units: 8, collectionPoint: 'SP Keller · Faser 2', homeId: 'DO-MAE-60-04', docs: ['Montageprotokoll.pdf'] },
  {
    id: 2102, number: 'WO-24133', status: 'in_progress', from: [9, 30], to: [12, 0],
    customer: ['Sabine', 'Krüger', '0231 555 0142'], address: ['Kirchweg', '22', '44225', 'Dortmund', '2. OG links'],
    units: 6, plannedGfta: 1, collectionPoint: 'SP Keller · Faser 3', homeId: 'DO-KIR-22-01',
    accessNote: 'Schlüssel für den Keller bei der Hausverwaltung (Tel. 0231 555 0100).', note: 'Kundin arbeitet bis 12 Uhr im Homeoffice. Bitte zweimal klingeln.',
    docs: ['Lageplan Steigzone.pdf', 'Netzplan NE4.pdf', 'Begehungsprotokoll.pdf', 'Faserzuordnung.pdf'], images: ['Steigzone Keller', 'Treppenhaus', 'Flur Wohnung'],
  },
  { id: 2103, number: 'WO-24130', status: 'assigned', from: [13, 0], to: [14, 0], customer: ['Ayşe', 'Öztürk', '0231 555 0130'], address: ['Hohe Str.', '5', '44139', 'Dortmund', 'EG links'], units: 4, plannedGfta: 2, collectionPoint: 'SP Flur EG · Faser 1', homeId: 'DO-HOH-5-01', images: ['Hausansicht'], mdu: true },
  { id: 2104, number: 'WO-24135', status: 'assigned', from: [14, 30], to: [16, 0], customer: ['Lukas', 'Fischer', '0231 555 0135'], address: ['Kaiserstr.', '112', '44135', 'Dortmund', 'Keller'], units: 12, collectionPoint: 'SP Keller · Faser 1–12', homeId: 'DO-KAI-112', failedVisits: 1, note: 'Zweiter Versuch: letzte Woche kein Zugang zum Keller.', docs: ['Spleißplan.pdf'] },
  { id: 2105, number: 'WO-24138', status: 'assigned', from: [16, 15], to: [17, 15], customer: ['Ewa', 'Wójcik', '0231 555 0138'], address: ['Hansastr.', '8', '44137', 'Dortmund', '3. OG rechts'], kind: 'mfh', units: 10, homeId: 'DO-HAN-8-07', priority: 'urgent', slaHours: 10, note: 'Kein Signal seit gestern. ONT blinkt rot.' },
];

function seed(): Db {
  const jobs: JobRecord[] = seeds.map((s) => {
    const [street, houseNumber, postcode, city, unit] = s.address;
    return {
      technicianId: 101,
      report: null,
      resultRef: null,
      location: null,
      noLocationReason: null,
      history: [],
      job: {
        id: s.id,
        number: s.number,
        status: s.status,
        priority: s.priority ?? 'normal',
        scheduledStart: at(...s.from),
        scheduledEnd: at(...s.to),
        slaDueAt: s.slaHours ? new Date(Date.now() + s.slaHours * 3600_000).toISOString() : null,
        customerName: `${s.customer[0]} ${s.customer[1]}`,
        address: { street, houseNumber, postcode, city, unit: unit ?? null },
        version: 1,
        customer: { firstName: s.customer[0], lastName: s.customer[1], phone: s.customer[2] },
        accessNote: s.accessNote ?? null,
        building: { kind: s.kind ?? 'mfh', units: s.units ?? 1, plannedGfta: s.plannedGfta ?? 0, collectionPoint: s.collectionPoint ?? null, homeId: s.homeId ?? null },
        documents: (s.docs ?? []).map((name, i) => ({ id: s.id * 10 + i, name, kind: name.includes('protokoll') ? 'protocol' : name.includes('plan') ? 'plan' : 'other', url: null })),
        images: (s.images ?? []).map((caption, i) => ({ id: s.id * 10 + 5 + i, caption, url: null })),
        noteFromOffice: s.note ?? null,
        results: s.mdu ? MDU_RESULTS : RESULTS,
        templateVersion: 5,
        catalog: s.mdu ? MDU_CATALOG : CATALOG,
        failedVisits: s.failedVisits ?? 0,
      },
    };
  });

  return {
    day: localDay(),
    users: [
      { id: 101, email: 'j.weber@firma.de', password: TEST_PASSWORD, firstName: 'Jonas', lastName: 'Weber', roles: ['technician'], locale: 'de', tenant, failedLogins: 0, lockedUntil: null },
      { id: 104, email: 'p.nowak@firma.de', password: TEST_PASSWORD, firstName: 'Piotr', lastName: 'Nowak', roles: ['technician'], locale: 'en', tenant, failedLogins: 0, lockedUntil: null },
      // An office account, to show that the technician web turns it away.
      { id: 1, email: 'a.keller@firma.de', password: TEST_PASSWORD, firstName: 'Anna', lastName: 'Keller', roles: ['admin', 'dispatcher'], locale: 'de', tenant, failedLogins: 0, lockedUntil: null },
    ],
    jobs,
    evidence: [],
    nextEvidenceId: 9001,
    idempotency: {},
  };
}

function load(): Db {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Db;
      if (d.day === localDay()) return d;
    }
  } catch {
    // corrupt or blocked storage: start fresh
  }
  return seed();
}

export let db: Db = load();
export const save = () => window.localStorage.setItem(KEY, JSON.stringify(db));
export function resetDb() {
  db = seed();
  save();
}
