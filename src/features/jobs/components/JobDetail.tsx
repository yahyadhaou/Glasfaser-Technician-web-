'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { addressLine, mapsUrl, useFormat } from '@/shared/lib/format';
import { LoadState, useErrorText } from '@/shared/ui';
import type { Transition } from '../api';
import { useChangeStatus, useJob } from '../queries';

/** The next step a technician takes from each status, in the order of a visit. */
const NEXT: Transition[] = ['on_route', 'arrived', 'in_progress'];

/** TW1 right column: everything for the selected job, and the one next action. */
export function JobDetail({ id }: { id: number }) {
  const { t } = useTranslation();
  const f = useFormat();
  const errorText = useErrorText();
  const q = useJob(id);
  const status = useChangeStatus();
  const job = q.data;

  return (
    <section id="job-detail" className="job" aria-live="polite">
      <LoadState isPending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {job && (
          <>
            <header className="job-head">
              <div>
                <div className="muted">{job.number} · {f.time(job.scheduledStart)}–{f.time(job.scheduledEnd)}</div>
                <h2>{job.customer.firstName} {job.customer.lastName}</h2>
                <div>{addressLine(job.address)}{job.address.unit ? ` · ${job.address.unit}` : ''}</div>
              </div>
              <span className="spacer" />
              <span className={`pill status-${job.status}`}>{t(`status.${job.status}`)}</span>
            </header>

            <div className="row">
              <a className="btn btn-lg" href={mapsUrl(job.address)} target="_blank" rel="noreferrer">{t('tw.job.openMaps')}</a>
              <a className="btn btn-lg" href={`tel:${job.customer.phone.replace(/\s/g, '')}`}>{t('tw.job.call')}</a>
              <span className="spacer" />
              {NEXT.filter((s) => job.allowedTransitions.includes(s)).map((s) => (
                <button key={s} type="button" className="btn btn-primary btn-lg" disabled={status.isPending} onClick={() => status.change(job, s)}>
                  {t(`tw.job.action.${s}`)}
                </button>
              ))}
              {job.canComplete && <Link className="btn btn-primary btn-lg" href={`/auftrag/${job.id}/abschluss`}>{t('tw.job.complete')}</Link>}
            </div>
            {status.isError && <div className="alert alert-bad" role="alert">{errorText(status.error)}</div>}
            {status.isPaused && <div className="alert alert-warn" role="status">{t('tw.wizard.waitingOnline')}</div>}
            {job.failedVisits > 0 && <div className="alert alert-warn">{t('tw.job.failedBefore', { count: job.failedVisits })}</div>}

            <section className="card pad facts" aria-label={t('tw.job.customer')}>
              <div><span className="sub">{t('tw.job.customer')}</span><b>{job.customer.firstName} {job.customer.lastName}</b></div>
              <div><span className="sub">{t('newOrder.phone')}</span><b>{job.customer.phone}</b></div>
              <div><span className="sub">{t('newOrder.kind')}</span><b>{t(`newOrder.kinds.${job.building.kind}`)} · {t('tw.job.units', { count: job.building.units })}</b></div>
              <div><span className="sub">{t('newOrder.plannedGfta')}</span><b>{job.building.plannedGfta}</b></div>
              <div><span className="sub">{t('newOrder.collectionPoint')}</span><b>{job.building.collectionPoint ?? '–'}</b></div>
              <div><span className="sub">Home-ID</span><b>{job.building.homeId ?? '–'}</b></div>
            </section>

            {(job.accessNote || job.noteFromOffice) && (
              <section className="card pad stack" style={{ gap: 6 }}>
                {job.accessNote && <div><span className="sub">{t('newOrder.access')}</span><div>{job.accessNote}</div></div>}
                {job.noteFromOffice && <div><span className="sub">{t('tw.job.officeNote')}</span><div>{job.noteFromOffice}</div></div>}
              </section>
            )}

            <div className="grid2">
              <section className="card pad stack" style={{ gap: 6 }}>
                <h3 className="h3">{t('tw.job.documents', { count: job.documents.length })}</h3>
                {job.documents.length === 0 && <span className="sub">–</span>}
                {job.documents.map((d) =>
                  d.url ? (
                    <a key={d.id} className="doc" href={d.url} target="_blank" rel="noreferrer">{d.name}</a>
                  ) : (
                    <span key={d.id} className="doc" aria-disabled="true">{d.name}<span className="sub"> · {t('tw.job.fileLater')}</span></span>
                  ),
                )}
              </section>
              <section className="card pad stack" style={{ gap: 6 }}>
                <h3 className="h3">{t('tw.job.images', { count: job.images.length })}</h3>
                {job.images.length === 0 && <span className="sub">–</span>}
                {job.images.map((i) => <span key={i.id} className="doc">{i.caption}</span>)}
              </section>
            </div>

            <section className="card pad stack" style={{ gap: 8 }}>
              <h3 className="h3">{t('tw.job.results')}</h3>
              <div className="chips">
                {job.results.filter((r) => r.kind === 'result_done').map((r) => (
                  <span key={r.ref} className="pill pill-grey">{f.text(r.name)}</span>
                ))}
              </div>
              <span className="sub">{t('tw.job.reportHint')}</span>
            </section>

            {job.canReportFailed && <Link className="danger-link" href={`/auftrag/${job.id}/nicht-moeglich`}>{t('tw.job.notDoable')}</Link>}
          </>
        )}
      </LoadState>
    </section>
  );
}
