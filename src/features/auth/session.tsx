'use client';

import { ApiError } from '@glasfaser/api-client';
import { MeDto, SessionResponse } from '@glasfaser/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { http } from '@/shared/api/client';
import { setLocale, type AppLocale } from '@/shared/i18n';

export type Me = z.infer<typeof MeDto>;
export type SignOutReason = 'logged_out' | 'expired';
export type SessionState = { status: 'loading' } | { status: 'signedOut'; reason?: SignOutReason } | { status: 'signedIn'; user: Me };

type SessionApi = {
  state: SessionState;
  login: (input: { email: string; password: string; rememberMe: boolean }) => Promise<void>;
  logout: () => Promise<void>;
  /** Switches the language now and stores it on the user (PATCH /me) so every device follows. */
  setUserLocale: (locale: AppLocale) => Promise<void>;
};

const SessionContext = createContext<SessionApi | null>(null);

/**
 * UX check only: this app is for technicians. The API enforces the role on every technician
 * endpoint (spec §13: frontend permission checks are not authorization).
 */
const isTechnician = (user: Me) => user.roles.includes('technician');

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const queryClient = useQueryClient();

  const signedIn = useCallback((user: Me, token: string) => {
    http.setAccessToken(token);
    setLocale(user.locale ?? user.tenant.defaultLocale);
    setState({ status: 'signedIn', user });
  }, []);

  const signedOut = useCallback(
    (reason?: SignOutReason) => {
      http.setAccessToken(null);
      // Customer data must not outlive the session in memory (GDPR, spec §13).
      queryClient.clear();
      setState({ status: 'signedOut', reason });
    },
    [queryClient],
  );

  useEffect(() => {
    http.setSessionExpiredHandler(() => signedOut('expired'));
    return () => http.setSessionExpiredHandler(null);
  }, [signedOut]);

  // The access token is memory-only, so a reload starts signed out; the refresh cookie restores the session.
  useEffect(() => {
    let cancelled = false;
    void http.refreshSession().then((s) => {
      if (cancelled) return;
      if (s && isTechnician(s.user)) signedIn(s.user, s.accessToken);
      else signedOut();
    });
    return () => {
      cancelled = true;
    };
  }, [signedIn, signedOut]);

  const value = useMemo<SessionApi>(
    () => ({
      state,
      login: async (input) => {
        const s = await http.request('/auth/login', { method: 'POST', body: input, schema: SessionResponse, skipRefresh: true });
        if (!isTechnician(s.user)) {
          http.setAccessToken(s.accessToken);
          await http.request('/auth/logout', { method: 'POST', skipRefresh: true }).catch(() => undefined);
          http.setAccessToken(null);
          throw new ApiError(403, 'not_technician', 'This account is not a technician account.');
        }
        signedIn(s.user, s.accessToken);
      },
      logout: async () => {
        await http.request('/auth/logout', { method: 'POST', skipRefresh: true }).catch(() => undefined);
        signedOut('logged_out');
      },
      setUserLocale: async (locale) => {
        setLocale(locale);
        const user = await http.request('/me', { method: 'PATCH', body: { locale }, schema: MeDto });
        setState((s) => (s.status === 'signedIn' ? { status: 'signedIn', user } : s));
      },
    }),
    [state, signedIn, signedOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
