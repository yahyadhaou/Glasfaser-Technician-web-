/** Every finished job ends with the shared location, or a reason (spec-fixes §9). */
import { setupServer } from 'msw/node';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('msw', async (original) => ({ ...(await original<typeof import('msw')>()), delay: async () => undefined }));
const store = new Map<string, string>();
vi.stubGlobal('window', { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
vi.stubGlobal('location', { href: 'http://localhost/', origin: 'http://localhost' });
const { db } = await import('../db');
const { issueSession } = await import('../server');
const { handlers } = await import('./index');
const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

it('a failed visit needs a location, or a reason plus a site photo', async () => {
  const record = db.jobs.find((j) => j.job.status === 'in_progress')!;
  const { accessToken } = issueSession(record.technicianId);
  const report = async (extra: object) => {
    const body = { expectedVersion: record.job.version, resultRef: '10060210', reason: 'ne3_fault', note: 'Kein Signal', callAttempts: [], evidenceIds: [], location: null, noLocationReason: null, ...extra };
    const res = await fetch(`http://localhost/api/v1/work-orders/${record.job.id}/failed-visit`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) });
    return res.status;
  };
  expect(await report({})).toBe(400);
  expect(await report({ noLocationReason: 'Kein GPS' })).toBe(422);
  const location = { latitude: 51.5, longitude: 7.46, accuracyM: 8, capturedAt: new Date().toISOString() };
  expect(await report({ location })).toBe(200);
  expect(record).toMatchObject({ location, resultRef: '10060210' });
});
