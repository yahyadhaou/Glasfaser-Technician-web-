/**
 * NEXT_PUBLIC_API_MOCKING=partial: sign-in is answered by the real API, the jobs by the mock.
 * Delete this file when the jobs use the real API.
 */
import { SessionResponse } from '@glasfaser/contracts';
import { bypass, http } from 'msw';
import { acceptRealSession } from './server';

async function forward({ request }: { request: Request }) {
  const res = await fetch(bypass(request));
  if (res.ok && res.headers.get('Content-Type')?.includes('json')) {
    const session = SessionResponse.safeParse(await res.clone().json());
    if (session.success) acceptRealSession(session.data.accessToken, session.data.user.id);
  }
  return res;
}

export const realSignIn = ['/api/v1/auth/*', '/api/v1/me'].map((path) => http.all(path, forward));
