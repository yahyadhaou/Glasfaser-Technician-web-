import { TechJobDetail, TechJobMutationResponse, TodayResponse, type TechTransition } from '@glasfaser/contracts';
import type { z } from 'zod';
import { http } from '@/shared/api/client';

/**
 * Jobs API: the ONLY place that knows these endpoint paths. Components use the hooks in
 * queries.ts, never this file directly. Replacing the mock with the real backend needs no change
 * here as long as the backend follows packages/contracts.
 */
export type TechJob = z.infer<typeof TechJobDetail>;
export type TodayData = z.infer<typeof TodayResponse>;
export type Transition = z.infer<typeof TechTransition>;

export const jobsApi = {
  today: (signal?: AbortSignal) => http.get('/technicians/me/today', TodayResponse, signal),

  detail: (id: number, signal?: AbortSignal) => http.get(`/technicians/me/jobs/${id}`, TechJobDetail, signal),

  changeStatus: (input: { id: number; to: Transition; expectedVersion: number; requestId: string }) =>
    http.post(`/work-orders/${input.id}/status`, { to: input.to, expectedVersion: input.expectedVersion }, TechJobMutationResponse, input.requestId),
};
