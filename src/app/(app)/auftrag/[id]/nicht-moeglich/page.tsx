'use client';

import { useParams } from 'next/navigation';
import { FailedVisitForm } from '@/features/failed-visit/FailedVisitForm';
import { useJob } from '@/features/jobs/queries';
import { LoadState } from '@/shared/ui';
import { JobGate } from '../JobGate';

export default function FailedVisitPage() {
  const id = Number(useParams<{ id: string }>().id);
  const q = useJob(id);
  return (
    <div className="page">
      <LoadState isPending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data && (
          <JobGate job={q.data} allowed={q.data.canReportFailed}>
            <FailedVisitForm job={q.data} />
          </JobGate>
        )}
      </LoadState>
    </div>
  );
}
