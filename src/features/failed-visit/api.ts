'use client';

import { TechJobMutationResponse } from '@glasfaser/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applyServerJob } from '@/features/jobs/queries';
import { http } from '@/shared/api/client';
import type { FailedVisitBody } from './model';

export const failedVisitApi = {
  submit: (jobId: number, body: FailedVisitBody, requestId: string) =>
    http.post(`/work-orders/${jobId}/failed-visit`, body, TechJobMutationResponse, requestId),
};

type Vars = { jobId: number; body: FailedVisitBody; requestId: string };

export function useReportFailedVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['failed-visit'],
    mutationFn: (v: Vars) => failedVisitApi.submit(v.jobId, v.body, v.requestId),
    onSuccess: ({ job }) => applyServerJob(qc, job),
  });
}
