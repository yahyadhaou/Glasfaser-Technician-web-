'use client';

import { CompletionDetails, TechJobMutationResponse } from '@glasfaser/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applyServerJob } from '@/features/jobs/queries';
import { http, isApiError } from '@/shared/api/client';
import type { CompletionBody, Question } from './model';

export const completionApi = {
  submit: (jobId: number, body: CompletionBody, requestId: string) =>
    http.post(`/work-orders/${jobId}/completion`, body, TechJobMutationResponse, requestId),
};

/** The questions the server says are still missing (422 completion_requirements_unmet), else null. */
export function missingFrom(err: unknown): Question[] | null {
  if (!isApiError(err) || err.code !== 'completion_requirements_unmet') return null;
  const d = CompletionDetails.safeParse(err.details);
  return d.success ? d.data.missing : null;
}

type Vars = { jobId: number; body: CompletionBody; requestId: string };

/** Completion counts only after the server acknowledged it (spec §14). Paused while offline, resumed with the same request id. */
export function useSubmitCompletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['completion'],
    mutationFn: (v: Vars) => completionApi.submit(v.jobId, v.body, v.requestId),
    onSuccess: ({ job }) => applyServerJob(qc, job),
  });
}
