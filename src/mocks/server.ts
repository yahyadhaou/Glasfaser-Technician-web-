/**
 * Server behaviour the mock imitates, in one place: auth, error shape, idempotency, the status
 * machine. These are the rules the real Express backend must keep (spec §3, §12).
 */
import { HttpResponse, delay } from 'msw';
import type { TechJobDetail, WorkOrderStatus } from '@glasfaser/contracts';
import type { z } from 'zod';
import { db, save, type JobRecord } from './db';

type Status = z.infer<typeof WorkOrderStatus>;

/** Spec error body: { error: { code, message, requestId, details } }. */
export const fail = (status: number, code: string, message: string, details?: unknown) =>
  HttpResponse.json({ error: { code, message, requestId: `mock-${crypto.randomUUID().slice(0, 8)}`, details } }, { status });

/** A realistic pause so loading states are visible in development. */
export const latency = () => delay(180 + Math.round(Math.random() * 220));

// --- Auth ---------------------------------------------------------------------------------
// The refresh cookie is simulated in localStorage; only this mock reads it.
const REFRESH_KEY = 'glasfaser.tw.mock.refresh';
const tokens = new Map<string, number>();

export function issueSession(userId: number) {
  const token = `mock.${userId}.${crypto.randomUUID()}`;
  tokens.set(token, userId);
  window.localStorage.setItem(REFRESH_KEY, String(userId));
  return { accessToken: token, expiresIn: 900 };
}
/** For NEXT_PUBLIC_API_MOCKING=partial: the mock accepts a session that the real API gave out. */
export const acceptRealSession = (token: string, userId: number) => void tokens.set(token, userId);
export const refreshUserId = () => Number(window.localStorage.getItem(REFRESH_KEY)) || null;
export const endSession = (request: Request) => {
  tokens.delete(bearer(request) ?? '');
  window.localStorage.removeItem(REFRESH_KEY);
};
const bearer = (r: Request) => r.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null;

/** Returns the signed-in technician's id, or a 401/403 response. */
export function requireTechnician(request: Request): number | Response {
  const id = tokens.get(bearer(request) ?? '');
  if (!id) return fail(401, 'unauthenticated', 'Sign in again.');
  const user = db.users.find((u) => u.id === id);
  if (!user?.roles.includes('technician')) return fail(403, 'forbidden', 'Technicians only.');
  return id;
}
export const currentUserId = (request: Request) => tokens.get(bearer(request) ?? '') ?? null;

// --- Idempotency ----------------------------------------------------------------------------
/**
 * Runs a mutation once per Idempotency-Key. A repeat with the same key gets the stored response,
 * so a retry after a timeout never doubles the effect.
 */
export async function idempotent(request: Request, run: () => Promise<Response> | Response): Promise<Response> {
  const key = request.headers.get('Idempotency-Key');
  if (!key) return fail(400, 'validation_failed', 'Idempotency-Key header is required.');
  const hit = db.idempotency[key];
  if (hit) return HttpResponse.json(hit.body as object, { status: hit.status });
  const res = await run();
  if (res.status < 500) {
    db.idempotency[key] = { status: res.status, body: await res.clone().json().catch(() => null) };
    save();
  }
  return res;
}

// --- Work order state -----------------------------------------------------------------------
const TRANSITIONS: Partial<Record<Status, Status[]>> = {
  assigned: ['on_route'],
  on_route: ['arrived'],
  arrived: ['in_progress'],
};

export const findJob = (technicianId: number, id: number): JobRecord | undefined =>
  db.jobs.find((j) => j.job.id === id && j.technicianId === technicianId);

/** The DTO the technician sees: the stored job plus what they may do now. */
export function toDto(r: JobRecord): z.infer<typeof TechJobDetail> {
  const s = r.job.status;
  return {
    ...r.job,
    allowedTransitions: (TRANSITIONS[s] ?? []).filter((x): x is 'on_route' | 'arrived' | 'in_progress' => x === 'on_route' || x === 'arrived' || x === 'in_progress'),
    canComplete: s === 'in_progress',
    canReportFailed: s === 'on_route' || s === 'arrived' || s === 'in_progress',
  };
}

export const canTransition = (from: Status, to: Status) => (TRANSITIONS[from] ?? []).includes(to);

/** One transaction: status + history + version (spec §12). */
export function transition(r: JobRecord, to: Status, requestId: string) {
  r.history.push({ at: new Date().toISOString(), from: r.job.status, to, requestId });
  r.job.status = to;
  r.job.version += 1;
  save();
}
