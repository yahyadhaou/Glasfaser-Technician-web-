'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { JobDetail } from '@/features/jobs/components/JobDetail';
import { JobList } from '@/features/jobs/components/JobList';
import { useToday } from '@/features/jobs/queries';
import { LoadState, Toast } from '@/shared/ui';

/** TW1 "Split": the day on the left, the selected job on the right. */
export default function TodayPage() {
  return (
    <Suspense fallback={null}>
      <Today />
    </Suspense>
  );
}

const ACTIVE = ['on_route', 'arrived', 'in_progress'];

function Today() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const today = useToday();
  const [toast, setToast] = useState(() => (params.get('done') ? t('tw.day.completedToast') : params.get('failed') ? t('tw.day.failedToast') : null));

  // The done/failed flag is a one-time message: drop it from the URL so a reload does not repeat it.
  useEffect(() => {
    if (!params.get('done') && !params.get('failed')) return;
    const job = params.get('job');
    router.replace(job ? `${pathname}?job=${job}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  const select = (id: number) => {
    router.replace(`${pathname}?job=${id}`, { scroll: false });
    // On phones the job is below the list: bring it into view after a tap.
    if (window.matchMedia('(max-width: 720px)').matches) requestAnimationFrame(() => document.getElementById('job-detail')?.scrollIntoView({ block: 'start' }));
  };

  const items = today.data?.items ?? [];
  // Default selection: the job in progress, else the next open one, else the first.
  const fallback = items.find((j) => ACTIVE.includes(j.status)) ?? items.find((j) => ['assigned', 'planned'].includes(j.status)) ?? items[0];
  const selectedId = Number(params.get('job')) || fallback?.id || null;

  return (
    <div className="split">
      <LoadState isPending={today.isPending} error={today.error} onRetry={() => void today.refetch()}>
        {today.data && <JobList data={today.data} selectedId={selectedId} onSelect={select} />}
        {selectedId ? <JobDetail key={selectedId} id={selectedId} /> : null}
      </LoadState>
      {toast && <Toast text={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
