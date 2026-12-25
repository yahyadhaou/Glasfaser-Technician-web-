import { LoginRequest } from '@glasfaser/contracts';
import { HttpResponse, http } from 'msw';
import { db, resetDb, save, type MockUser } from '../db';
import { currentUserId, endSession, fail, issueSession, latency, refreshUserId } from '../server';

const base = '/api/v1';
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const publicUser = ({ password: _p, failedLogins: _f, lockedUntil: _l, ...me }: MockUser) => me;

export const authHandlers = [
  http.post(`${base}/auth/login`, async ({ request }) => {
    await latency();
    const parsed = LoginRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(400, 'validation_failed', 'Invalid body.', parsed.error.flatten());
    const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (user?.lockedUntil && new Date(user.lockedUntil) > new Date()) return fail(423, 'account_locked', 'Account locked.', { lockedUntil: user.lockedUntil });
    if (!user || user.password !== parsed.data.password) {
      if (user) {
        user.failedLogins += 1;
        if (user.failedLogins >= MAX_ATTEMPTS) {
          user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString();
          user.failedLogins = 0;
          save();
          return fail(423, 'account_locked', 'Account locked.', { lockedUntil: user.lockedUntil });
        }
        save();
      }
      // Same answer for unknown e-mail and wrong password: no account enumeration.
      return fail(401, 'invalid_credentials', 'E-mail or password is wrong.', { attemptsLeft: user ? MAX_ATTEMPTS - user.failedLogins : MAX_ATTEMPTS - 1 });
    }
    user.failedLogins = 0;
    user.lockedUntil = null;
    save();
    return HttpResponse.json({ ...issueSession(user.id), user: publicUser(user) });
  }),

  http.post(`${base}/auth/refresh`, async () => {
    const id = refreshUserId();
    const user = db.users.find((u) => u.id === id);
    if (!user) return fail(401, 'unauthenticated', 'No session.');
    return HttpResponse.json({ ...issueSession(user.id), user: publicUser(user) });
  }),

  http.post(`${base}/auth/logout`, ({ request }) => {
    endSession(request);
    return new HttpResponse(null, { status: 204 });
  }),

  http.patch(`${base}/me`, async ({ request }) => {
    const id = currentUserId(request);
    const user = db.users.find((u) => u.id === id);
    if (!user) return fail(401, 'unauthenticated', 'Sign in again.');
    const body = (await request.json().catch(() => ({}))) as { locale?: unknown };
    if (body.locale !== 'de' && body.locale !== 'en') return fail(400, 'validation_failed', 'locale must be de or en.');
    user.locale = body.locale;
    save();
    return HttpResponse.json(publicUser(user));
  }),

  /** Development helper: start the day again. */
  http.post(`${base}/_mock/reset`, () => {
    resetDb();
    return new HttpResponse(null, { status: 204 });
  }),
];
