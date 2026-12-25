'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { newRequestId } from '@/shared/lib/request-id';
import { jobsApi, type TechJob, type TodayData, type Transition } from './api';

/** Query keys in one place: invalidation and cache updates can never drift from the queries. */
export const jobKeys = {
  all: ['jobs'] as const,
  today: () => [...jobKeys.all, 'today'] as const,
  detail: (id: number) => [...jobKeys.all, 'detail', id] as const,
};

export const useToday = () =>
  useQuery({
    queryKey: jobKeys.today(),
    queryFn: ({ signal }) => jobsApi.today(signal),
    // The day changes while the technician works (office re-plans): refresh in the background.
    refetchInterval: 60_000,
  });

export const useJob = (id: number | null) =>
  useQuery({
    queryKey: jobKeys.detail(id ?? 0),
    queryFn: ({ signal }) => jobsApi.detail(id!, signal),
    enabled: id !== null,
  });

/** Writes the canonical job the server returned into both caches, so the UI shows server truth at once. */
export function applyServerJob(qc: QueryClient, job: TechJob) {
  qc.setQueryData(jobKeys.detail(job.id), job);
  qc.setQueryData<TodayData>(jobKeys.today(), (d) =>
    d ? { ...d, items: d.items.map((j) => (j.id === job.id ? { ...j, status: job.status, version: job.version } : j)) } : d,
  );
}

type StatusVars = { id: number; to: Transition; expectedVersion: number; requestId: string };

export function useChangeStatus() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationKey: ['jobs', 'status'],
    // Everything the call needs travels in the variables: a retry (or a resume after being
    // offline) re-runs mutationFn with the SAME variables, so the same request id.
    mutationFn: (v: StatusVars) => jobsApi.changeStatus(v),
    onSuccess: ({ job: fresh }) => applyServerJob(qc, fresh),
    // A version conflict or a refused transition: reload so the technician sees the current state.
    onError: () => void qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
  return {
    ...m,
    /** One press of a status button = one new request id. */
    change: (job: TechJob, to: Transition) => m.mutate({ id: job.id, to, expectedVersion: job.version, requestId: newRequestId() }),
  };
}
