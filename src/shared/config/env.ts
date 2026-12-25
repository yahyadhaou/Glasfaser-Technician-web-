/**
 * The only place that reads environment variables. Everything else imports `env`.
 * NEXT_PUBLIC_* values are inlined at build time, so they must be read with literal names.
 */
export const env = {
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE ?? '/api/v1',
  /** "enabled": the MSW mock API in the browser answers every /api/v1 call (development only).
   *  "partial": sign-in goes to the real API, the mock answers the rest. */
  apiMocking: process.env.NEXT_PUBLIC_API_MOCKING === 'enabled' || process.env.NEXT_PUBLIC_API_MOCKING === 'partial',
} as const;
