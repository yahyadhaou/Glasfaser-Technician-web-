'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/shared/lib/format';
import { Field } from '@/shared/ui';
import { locate, type LocateError } from './locate';
import type { LocationAnswer } from './model';

/**
 * "Standort teilen": the last thing on every report. The position is read only when the button is
 * tapped. If the device gives none, a short reason takes its place, so a job is never stuck.
 */
export function LocationShare({ value, onChange, error }: { value: LocationAnswer; onChange: (v: LocationAnswer) => void; error?: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<LocateError | null>(null);

  const share = async () => {
    setBusy(true);
    setFailed(null);
    try {
      onChange({ position: await locate(), reason: '' });
    } catch (e) {
      setFailed(e === 'denied' ? 'denied' : 'unavailable');
    } finally {
      setBusy(false);
    }
  };
  const p = value.position;

  return (
    <section className="location-card" data-done={p !== null} aria-labelledby="location-title">
      <div className="row">
        <strong id="location-title">{t('tw.location.title')}</strong>
        <span className="spacer" />
        {p && <span className="pill pill-ok">✓ {t('tw.location.shared')}</span>}
      </div>
      <p className="hint" style={{ margin: 0 }} role="status">
        {p ? t('tw.location.sharedAt', { time: f.time(p.capturedAt), meters: Math.round(p.accuracyM) }) : t('tw.location.hint')}
      </p>
      <button type="button" className={`btn btn-lg${p ? '' : ' btn-primary'}`} onClick={() => void share()} disabled={busy}>
        {busy ? t('tw.location.busy') : p ? t('tw.location.again') : t('tw.location.share')}
      </button>
      {failed && <div className="alert alert-warn" role="alert">{t(`tw.location.${failed}`)}</div>}
      {!p && (failed || value.reason) && (
        <Field label={t('tw.location.reason')}>
          {(a) => <input {...a} className="input" maxLength={200} placeholder={t('tw.location.reasonPh')} value={value.reason} onChange={(e) => onChange({ position: null, reason: e.target.value })} />}
        </Field>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}
