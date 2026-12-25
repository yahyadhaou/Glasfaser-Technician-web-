'use client';

import { useTranslation } from 'react-i18next';
import type { TodayData } from '../api';
import { useFormat } from '@/shared/lib/format';

type Item = TodayData['items'][number];

const TAG: Partial<Record<Item['status'], string>> = {
  completed: 'pill-ok',
  ready_for_completion: 'pill-ok',
  closed: 'pill-ok',
  on_route: 'pill-assigned',
  arrived: 'pill-assigned',
  in_progress: 'pill-now',
  failed: 'pill-bad',
};

/** TW1 left column: "Mein Tag". Selection lives in the URL (?job=), so reload and back keep it. */
export function JobList({ data, selectedId, onSelect }: { data: TodayData; selectedId: number | null; onSelect: (id: number) => void }) {
  const { t } = useTranslation();
  const f = useFormat();
  const soon = Date.now() + 24 * 3600_000;
  const done = data.items.filter((j) => ['completed', 'ready_for_completion', 'closed'].includes(j.status)).length;

  return (
    <section className="day" aria-labelledby="day-title">
      <div className="day-head">
        <div className="muted">{f.dayLong(`${data.date}T12:00:00Z`)} · {t('tw.day.progress', { done, total: data.items.length })}</div>
        <h1 id="day-title">{t('tw.day.title')}</h1>
      </div>
      {data.items.length === 0 ? (
        <p className="pad muted">{t('tw.day.empty')}</p>
      ) : (
        <ul className="day-list">
          {data.items.map((j) => {
            const sla = j.slaDueAt && new Date(j.slaDueAt).getTime() < soon && !TAG[j.status]?.includes('ok');
            return (
              <li key={j.id}>
                <button type="button" className="job-row" aria-current={j.id === selectedId} onClick={() => onSelect(j.id)}>
                  <span className="job-time">
                    <b>{f.time(j.scheduledStart)}</b>
                    <span className="sub">{f.time(j.scheduledEnd)}</span>
                  </span>
                  <span className="job-main">
                    <b>{j.customerName}</b>
                    <span className="sub">{j.address.street} {j.address.houseNumber}{j.address.unit ? ` · ${j.address.unit}` : ''}</span>
                  </span>
                  <span className="job-tags">
                    {TAG[j.status] && <span className={`pill ${TAG[j.status]}`}>{t(`status.${j.status}`)}</span>}
                    {sla && <span className="pill pill-bad">{t('tw.day.sla')}</span>}
                    {j.priority === 'urgent' && <span className="pill pill-bad">{t('priority.urgent')}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
