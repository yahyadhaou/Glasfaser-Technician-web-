'use client';

import { FailReason } from '@glasfaser/contracts';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PhotoDrop } from '@/features/evidence/PhotoDrop';
import { useEvidence, type EvidenceRef } from '@/features/evidence/useEvidence';
import type { TechJob } from '@/features/jobs/api';
import { LocationShare } from '@/features/location/LocationShare';
import { emptyLocation } from '@/features/location/model';
import { useFormat } from '@/shared/lib/format';
import { newRequestId } from '@/shared/lib/request-id';
import { Field, useErrorText } from '@/shared/ui';
import { useReportFailedVisit } from './api';
import { MAIN_REASONS, needsCalls, toRequest, validate, type Reason } from './model';

/** "Nicht durchführbar": reason + proof. The order goes back to the office's re-plan queue. */
export function FailedVisitForm({ job }: { job: TechJob }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'de';
  const f = useFormat();
  const router = useRouter();
  const errorText = useErrorText();
  const failedResults = job.results.filter((r) => r.kind === 'result_failed');
  // Preselected when the technician came from the report's result step.
  const fromQuery = useSearchParams().get('result');
  const [resultRef, setResultRef] = useState<string | null>(
    failedResults.some((r) => r.ref === fromQuery) ? fromQuery : failedResults.length === 1 ? failedResults[0]!.ref : null,
  );
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState('');
  const [calls, setCalls] = useState<string[]>([]);
  const [evidence, setEvidence] = useState<EvidenceRef[]>([]);
  const [location, setLocation] = useState(emptyLocation);
  // Errors appear after the first submit attempt, then follow the form live.
  const [attempted, setAttempted] = useState(false);
  const ev = useEvidence(job.id, [], setEvidence);
  const requestId = useRef<string | null>(null);

  const submit = useReportFailedVisit();

  const form = { resultRef, reason, note, calls, evidence, location };
  const errors: Record<string, string> = attempted ? validate(form) : {};
  const err = (k: string) => (errors[k] ? t(`tw.failed.err.${errors[k]}`) : undefined);

  const onSubmit = () => {
    setAttempted(true);
    if (Object.keys(validate(form)).length) return;
    requestId.current ??= newRequestId();
    submit.mutate(
      { jobId: job.id, body: toRequest(form, job.version), requestId: requestId.current },
      { onSuccess: () => router.replace(`/heute?job=${job.id}&failed=1`), onError: () => (requestId.current = null) },
    );
  };

  return (
    <div className="card pad stack" style={{ maxWidth: 820 }}>
      <div className="muted">{job.number} · {job.customer.firstName} {job.customer.lastName}</div>
      <h1 className="focus-title">{t('tw.failed.title')}</h1>
      <p className="focus-hint">{t('tw.failed.intro')}</p>
      {job.failedVisits >= 2 && <div className="alert alert-warn">{t('tw.failed.third')}</div>}

      <fieldset className="stack" style={{ gap: 8 }}>
        <legend className="h3">{t('tw.failed.position')}</legend>
        <div role="radiogroup" aria-label={t('tw.failed.position')} className="result-grid result-grid-small">
          {failedResults.map((r) => (
            <button key={r.ref} type="button" role="radio" aria-checked={resultRef === r.ref} className="result-btn result-btn-bad" onClick={() => setResultRef(r.ref)}>
              <span className="result-name">{r.name[lang]}</span>
              <span className="result-meta mono">{r.ref}</span>
            </button>
          ))}
        </div>
        {err('result') && <p className="field-error" role="alert">{err('result')}</p>}
      </fieldset>

      <fieldset className="stack" style={{ gap: 8 }}>
        <legend className="h3">{t('tw.failed.reason')}</legend>
        <div className="reason-main">
          {MAIN_REASONS.map((r) => (
            <button key={r} type="button" className="reason-btn" aria-pressed={reason === r} onClick={() => setReason(r)}>
              <b>{t(`reasons.${r}`)}</b>
              <span className="sub">{t(`tw.failed.reasonHint.${r}`)}</span>
            </button>
          ))}
        </div>
        <div className="chips" aria-label={t('tw.failed.otherReasons')}>
          {FailReason.options.filter((r) => !MAIN_REASONS.includes(r)).map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={reason === r} onClick={() => setReason(r)}>{t(`reasons.${r}`)}</button>
          ))}
        </div>
        {reason && !MAIN_REASONS.includes(reason) && <p className="hint" style={{ margin: 0 }}>{t(`tw.failed.reasonHint.${reason}`)}</p>}
        {err('reason') && <p className="field-error" role="alert">{err('reason')}</p>}
      </fieldset>

      {needsCalls(reason) && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row">
            <strong>{t('tw.failed.calls')}</strong>
            <span className="spacer" />
            <a className="btn btn-sm" href={`tel:${job.customer.phone.replace(/\s/g, '')}`}>{t('tw.failed.call', { phone: job.customer.phone })}</a>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setCalls((c) => [...c, new Date().toISOString()])} disabled={calls.length >= 10}>{t('tw.failed.logCall')}</button>
          </div>
          {calls.length > 0 ? (
            <ul className="chips" aria-label={t('tw.failed.calls')}>
              {calls.map((c, i) => (
                <li key={c} className="pill pill-grey">
                  {t('tw.failed.callAt', { n: i + 1, time: f.time(c) })}{' '}
                  <button type="button" className="link-btn" onClick={() => setCalls((l) => l.filter((x) => x !== c))} aria-label={t('common.remove', { name: f.time(c) })}>✕</button>
                </li>
              ))}
            </ul>
          ) : (
            <span className="sub">{t('tw.failed.noCalls')}</span>
          )}
          {err('calls') && <p className="field-error" role="alert">{err('calls')}</p>}
          <PhotoDrop ev={ev} group="callList" label={t('tw.failed.callList')} min={1} />
          {err('callList') && <p className="field-error" role="alert">{err('callList')}</p>}
        </div>
      )}

      <Field label={t('tw.failed.note')} error={err('note')}>
        {(p) => <textarea {...p} className="input" rows={3} placeholder={t('tw.failed.notePh')} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>

      <LocationShare value={location} onChange={setLocation} error={errors.location ? t('tw.location.required') : undefined} />

      <PhotoDrop ev={ev} group="site" label={t('tw.failed.sitePhoto')} min={location.position ? 0 : 1} optional={location.position !== null} />
      <span className="sub">{location.position ? t('tw.failed.sitePhotoOptional') : t('tw.failed.sitePhotoHint')}</span>
      {err('site') && <p className="field-error" role="alert">{err('site')}</p>}

      {err('uploading') && <div className="alert alert-warn" role="alert">{err('uploading')}</div>}
      {submit.isError && <div className="alert alert-bad" role="alert">{errorText(submit.error)}</div>}
      {submit.isPaused && <div className="alert alert-warn" role="status">{t('tw.wizard.waitingOnline')}</div>}

      <div className="row">
        <button type="button" className="btn btn-lg" onClick={() => router.push(`/heute?job=${job.id}`)}>{t('common.cancel')}</button>
        <span className="spacer" />
        <button type="button" className="btn btn-danger btn-lg" onClick={onSubmit} disabled={submit.isPending}>{submit.isPending ? t('tw.wizard.sending') : t('tw.failed.submit')}</button>
      </div>
    </div>
  );
}
