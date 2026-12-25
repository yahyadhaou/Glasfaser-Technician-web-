'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TechJob } from '@/features/jobs/api';

/** Shows the page only when the server allows the action now (e.g. after "Arbeit beginnen"). */
export function JobGate({ job, allowed, children }: { job: TechJob; allowed: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  if (allowed) return <>{children}</>;
  return (
    <div className="card pad stack" style={{ maxWidth: 560 }}>
      <h1 className="h2">{job.number}</h1>
      <p style={{ margin: 0 }}>{t('tw.gate.notNow', { status: t(`status.${job.status}`) })}</p>
      <Link className="btn btn-primary btn-lg" href={`/heute?job=${job.id}`}>{t('tw.gate.back')}</Link>
    </div>
  );
}
