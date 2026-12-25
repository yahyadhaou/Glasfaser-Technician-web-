'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { ResultOption } from '../model';

type Props = {
  jobId: number;
  results: ResultOption[];
  value: string | null;
  onChange: (ref: string) => void;
  error?: string;
};

/**
 * First step of the report: what the job turned out to be. There are no order types; the result
 * decides which questions follow. "Nicht erledigt" results go to the failed-visit form instead.
 */
export function ResultPicker({ jobId, results, value, onChange, error }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'de';
  const done = results.filter((r) => r.kind === 'result_done');
  const failed = results.filter((r) => r.kind === 'result_failed');
  const count = (r: ResultOption) => Object.values(r.questions).filter((m) => m !== 'off').length;

  return (
    <div className="stack">
      <div role="radiogroup" aria-label={t('tw.result.done')} className="result-grid">
        {done.map((r) => (
          <button key={r.ref} type="button" role="radio" aria-checked={value === r.ref} className="result-btn" onClick={() => onChange(r.ref)}>
            <span className="result-name">{r.name[lang]}</span>
            <span className="result-meta">
              <span className="mono">{r.ref}</span> · {t('tw.result.questions', { count: count(r) })}
            </span>
          </button>
        ))}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}

      <section className="stack" style={{ gap: 8 }} aria-labelledby="failed-results">
        <h2 id="failed-results" className="h3">{t('tw.result.failed')}</h2>
        <p className="muted" style={{ margin: 0 }}>{t('tw.result.failedHint')}</p>
        <div className="result-grid result-grid-small">
          {failed.map((r) => (
            <Link key={r.ref} className="result-btn result-btn-bad" href={`/auftrag/${jobId}/nicht-moeglich?result=${r.ref}`}>
              <span className="result-name">{r.name[lang]}</span>
              <span className="result-meta mono">{r.ref}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
