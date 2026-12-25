'use client';

import { isApiError } from '@glasfaser/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SessionProvider } from '@/features/auth/session';
import { env } from '@/shared/config/env';
import { initialLocale, setLocale } from '@/shared/i18n';

/** Retry only what can succeed on a second try: network trouble and server faults, never 4xx. */
const retryable = (count: number, err: unknown) => count < 3 && (!isApiError(err) || err.retryable);

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: retryable, refetchOnWindowFocus: true },
      // Mutations carry their idempotency key in their variables, so retrying them is safe.
      mutations: { retry: retryable, retryDelay: (n) => Math.min(1000 * 2 ** n, 15_000) },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [boot, setBoot] = useState<'starting' | 'ready' | 'mockFailed'>(env.apiMocking ? 'starting' : 'ready');

  useEffect(() => {
    setLocale(initialLocale());
    if (!env.apiMocking) return;
    // Development only: start the mock API before the first request (the session refresh).
    // This dynamic import is the ONLY link from the app to src/mocks; it is dropped when mocking is off.
    import('@/mocks/browser')
      .then(({ startMockApi }) => startMockApi())
      .then((r) => r === 'ready' && setBoot('ready'))
      .catch((err: unknown) => {
        console.error('[mock API]', err);
        setBoot('mockFailed');
      });
  }, []);

  if (boot === 'mockFailed') return <MockFailed />;
  if (boot === 'starting') return <div className="boot" aria-busy="true" />;
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  );
}

/** Development only: the mock API could not start, so no request would get a real answer. */
function MockFailed() {
  const { t } = useTranslation();
  return (
    <main className="page">
      <div className="card pad stack" style={{ maxWidth: 560, margin: '40px auto' }} role="alert">
        <h1 className="h2">{t('mock.title')}</h1>
        <p style={{ margin: 0 }}>{t('mock.body')}</p>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => window.location.reload()}>{t('mock.reload')}</button>
      </div>
    </main>
  );
}
