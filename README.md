# Technician web

The browser app for technicians: today's jobs, status on the way, the completion report with photos and signature, and "not doable" reports. Design: TW1 "Split" (day list + job) for the day, TW2 "Focus" (one question per screen) for the report.

Runs on http://localhost:3001 with a mock API. Test accounts are in [`src/mocks/db.ts`](src/mocks/db.ts) (one is an office account, to show that it is turned away).

```
cd web
pnpm install
pnpm dev:tech
```

## How it is built

```
src/
  app/                 Routes only. Each page puts features together; no business logic here.
    providers.tsx      Query client, i18n, session — and the ONE place that may start the mock API.
    login/  (app)/heute/  (app)/auftrag/[id]/abschluss/  (app)/auftrag/[id]/nicht-moeglich/
  features/            One folder per use case. Each has the same parts:
    auth/                api calls in session.tsx, LoginForm, LanguageToggle
    jobs/                api.ts → queries.ts → components/ (JobList, JobDetail)
    evidence/            api.ts (upload-url + PUT), useEvidence, PhotoDrop
    completion/          model.ts (pure rules, tested), api.ts, useDraft, components/ (wizard, steps, signature)
    failed-visit/        model.ts, api.ts, FailedVisitForm
    sync/                SyncStatus: Offline / Syncing / Synced
  shared/              Used by every feature; never imports a feature.
    api/client.ts        The one HTTP client (from @glasfaser/api-client)
    config/env.ts        The one place that reads environment variables
    i18n/                Texts for this app (keys under "tw."), merged with packages/i18n
    lib/  ui/            Formatting, request ids, Field, LoadState, Toast
  mocks/               Development only: a fake backend (MSW). With mocking off it is never loaded.
```

Data flows one way: **component → hook (queries.ts / api.ts) → `http` client → `/api/v1/...`**. Components never call `fetch` and never know a URL. Each feature's `api.ts` is the only file that knows its endpoints, and every response is checked against the shared Zod schema from `@glasfaser/contracts` in development.

## Replacing the mock with the real API

Nothing in `features/` or `app/` changes. In `.env.local`:

```
NEXT_PUBLIC_API_MOCKING=disabled
NEXT_PUBLIC_API_BASE=https://api.example.com/api/v1
```

With mocking off, `providers.tsx` never loads `src/mocks`: its code sits in a separate chunk that no page requests. The backend has to follow the contracts in `packages/contracts` and the rules in `docs/architecture/spec-fixes.md` §6. The mock handlers are a working example of each rule: version checks, idempotency, required questions, 404 for other technicians' jobs.

## Rules that keep it reliable

- **Server decides.** The job says what is allowed now (`allowedTransitions`, `canComplete`, `canReportFailed`). The client only shows it.
- **Retries are safe.** Each user action gets one request id (Idempotency-Key), kept in the mutation's variables, so automatic retries and the offline queue send the same id. Only network errors, 5xx and rate limits are retried.
- **Version checks.** Every change sends `expectedVersion`; on `409` the job is reloaded.
- **Server answer wins.** After a change, the job from the response is written into the cache (`applyServerJob`).
- **Offline.** Changes wait in TanStack Query's queue and are sent when the connection is back; the top bar shows Offline / Syncing / Synced.
- **Done means acknowledged.** The report counts only after the server accepts it. Until then it is a draft in `sessionStorage` (survives a reload, gone when the tab closes, nothing personal in the URL).
- **Token in memory.** The access token never goes to storage; the session is restored with the HttpOnly refresh cookie.

## Checks

```
pnpm --filter @glasfaser/technician-web typecheck
pnpm --filter @glasfaser/technician-web test             # pure rules: steps, validation, request body
pnpm --filter @glasfaser/technician-web lint:boundaries  # mocks only via providers, shared never imports features, no fetch in components
pnpm --filter @glasfaser/technician-web i18n:check       # every key in German and English
```
