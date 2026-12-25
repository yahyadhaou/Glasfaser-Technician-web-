'use client';

import { useTranslation } from 'react-i18next';
import { PhotoDrop } from '@/features/evidence/PhotoDrop';
import type { EvidenceApi } from '@/features/evidence/useEvidence';
import { Field } from '@/shared/ui';
import { parseDecimal, type Catalog, type Draft, type Step, type StepErrors } from '../model';
import { SignaturePad } from './SignaturePad';

type Props = {
  step: Step;
  draft: Draft;
  update: <K extends keyof Draft>(k: K, v: Draft[K] | ((old: Draft[K]) => Draft[K])) => void;
  errors: StepErrors;
  ev: EvidenceApi;
  plannedGfta: number;
  catalog: Catalog;
};

/** Yes / No as two big toggle buttons (gloves, sunlight). null = not answered yet. */
function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={label} className="yesno">
      <button type="button" aria-pressed={value === true} onClick={() => onChange(true)}>{t('common.yes')}</button>
      <button type="button" aria-pressed={value === false} onClick={() => onChange(false)}>{t('common.no')}</button>
    </div>
  );
}

/** The inputs of one wizard step. Pure view: state lives in the draft, rules in model.ts. */
export function StepFields({ step, draft: d, update, errors, ev, plannedGfta, catalog }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'de';
  const err = (k: string) => (errors[k] ? t(`tw.wizard.err.${errors[k]}`) : undefined);
  const answerError = err('answer');

  switch (step) {
    case 'gfta': {
      const n = Math.max(0, Math.min(50, Number(d.gfta.count) || 0));
      return (
        <>
          <YesNo label={t('questions.gfta')} value={d.gfta.done} onChange={(v) => update('gfta', (o) => ({ ...o, done: v }))} />
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          {d.gfta.done && (
            <>
              <Field label={t('tw.wizard.gftaCount')} error={err('count')} hint={t('tw.wizard.planned', { count: plannedGfta })}>
                {(p) => <input {...p} className="input input-lg" inputMode="numeric" value={d.gfta.count} onChange={(e) => update('gfta', (o) => ({ ...o, count: e.target.value }))} />}
              </Field>
              {Number(d.gfta.count) !== plannedGfta && n > 0 && <div className="alert alert-warn">{t('tw.wizard.plannedDiffers', { planned: plannedGfta, done: n })}</div>}
              <div className="form-grid">
                {Array.from({ length: n }, (_, i) => (
                  <Field key={i} label={t('tw.wizard.gftaLocation', { n: i + 1 })} error={i === 0 ? err('locations') : undefined}>
                    {(p) => (
                      <input
                        {...p}
                        className="input"
                        placeholder={t('tw.wizard.gftaLocationPh')}
                        value={d.gfta.locations[i] ?? ''}
                        onChange={(e) => update('gfta', (o) => { const l = [...o.locations]; l[i] = e.target.value; return { ...o, locations: l }; })}
                      />
                    )}
                  </Field>
                ))}
              </div>
              <PhotoDrop ev={ev} group="gfta" label={t('tw.wizard.gftaPhotos')} optional />
            </>
          )}
        </>
      );
    }
    case 'splice':
      return (
        <>
          <YesNo label={t('questions.splice')} value={d.splice.done} onChange={(v) => update('splice', (o) => ({ ...o, done: v }))} />
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          {d.splice.done && (
            <>
              <div className="form-grid">
                <Field label={t('tw.wizard.spliceCount')} error={err('count')}>
                  {(p) => <input {...p} className="input input-lg" inputMode="numeric" value={d.splice.count} onChange={(e) => update('splice', (o) => ({ ...o, count: e.target.value }))} />}
                </Field>
                <Field label={t('tw.wizard.spliceMinutes')} error={err('minutes')}>
                  {(p) => <input {...p} className="input input-lg" inputMode="numeric" value={d.splice.minutes} onChange={(e) => update('splice', (o) => ({ ...o, minutes: e.target.value }))} />}
                </Field>
              </div>
              <PhotoDrop ev={ev} group="splice" label={t('tw.wizard.splicePhoto')} optional />
            </>
          )}
        </>
      );
    case 'collectionPoint':
      return (
        <>
          <YesNo label={t('questions.collectionPoint')} value={d.collectionPoint.done} onChange={(v) => update('collectionPoint', (o) => ({ ...o, done: v }))} />
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          {d.collectionPoint.done && (
            <>
              <Field label={t('tw.wizard.cpLocation')} error={err('location')}>
                {(p) => <input {...p} className="input input-lg" placeholder={t('tw.wizard.cpLocationPh')} value={d.collectionPoint.location} onChange={(e) => update('collectionPoint', (o) => ({ ...o, location: e.target.value }))} />}
              </Field>
              <PhotoDrop ev={ev} group="collectionPoint" label={t('tw.wizard.cpPhoto')} optional />
            </>
          )}
        </>
      );
    case 'ont':
      return (
        <>
          <YesNo label={t('questions.ont')} value={d.ont.done} onChange={(v) => update('ont', (o) => ({ ...o, done: v }))} />
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          {d.ont.done && (
            <Field label={t('tw.wizard.ontSerial')} error={err('serial')} hint={t('tw.wizard.ontHint')}>
              {(p) => <input {...p} className="input input-lg mono" autoCapitalize="characters" value={d.ont.serial} onChange={(e) => update('ont', { ...d.ont, serial: e.target.value })} />}
            </Field>
          )}
        </>
      );
    case 'material': {
      const setQty = (ref: string, v: string) => update('material', (m) => ({ ...m, positions: { ...m.positions, [ref]: v } }));
      const step1 = (ref: string, delta: number) => {
        const now = parseDecimal(d.material.positions[ref] ?? '') ?? 0;
        const next = Math.max(0, Math.round((now + delta) * 100) / 100);
        setQty(ref, next === 0 ? '' : String(next).replace('.', lang === 'de' ? ',' : '.'));
      };
      const other = d.material.other;
      const setOther = (fn: (l: typeof other) => typeof other) => update('material', (m) => ({ ...m, other: fn(m.other) }));
      return (
        <>
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          <section aria-labelledby="pos-title" className="stack" style={{ gap: 8 }}>
            <h3 id="pos-title" className="h3">{t('tw.wizard.positions')}</h3>
            <ul className="pos-list">
              {catalog.map((item) => {
                const id = `pos-${item.ref}`;
                const e = err(`pos.${item.ref}`);
                return (
                  <li key={item.ref} className="pos" data-booked={!!(parseDecimal(d.material.positions[item.ref] ?? '') ?? 0)}>
                    <label htmlFor={id} className="pos-main">
                      <b>{item.name[lang]}</b>
                      <span className="sub mono">{t('tw.wizard.articleRef', { ref: item.ref })} · {t(`units.${item.unit}`)}</span>
                    </label>
                    <div className="stepper">
                      <button type="button" className="btn" onClick={() => step1(item.ref, -1)} aria-label={t('tw.wizard.less', { name: item.name[lang] })}>−</button>
                      <input
                        id={id}
                        className="input input-lg"
                        inputMode={item.unit === 'pcs' ? 'numeric' : 'decimal'}
                        placeholder="0"
                        value={d.material.positions[item.ref] ?? ''}
                        aria-invalid={e ? true : undefined}
                        aria-describedby={e ? `${id}-err` : undefined}
                        onChange={(ev2) => setQty(item.ref, ev2.target.value)}
                      />
                      <span className="unit" aria-hidden="true">{t(`units.${item.unit}`)}</span>
                      <button type="button" className="btn" onClick={() => step1(item.ref, 1)} aria-label={t('tw.wizard.more', { name: item.name[lang] })}>+</button>
                    </div>
                    {e && <p id={`${id}-err`} className="field-error" role="alert">{e}</p>}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="other-title" className="stack" style={{ gap: 8 }}>
            <h3 id="other-title" className="h3">{t('tw.wizard.otherMaterial')} <span className="sub">{t('tw.wizard.optional')}</span></h3>
            {other.map((m, i) => (
              <div key={i} className="form-grid material-row">
                <Field label={t('tw.wizard.materialName', { n: i + 1 })} error={err(`material.${i}`)}>
                  {(p) => <input {...p} className="input" placeholder={t('tw.wizard.materialNamePh')} value={m.name} onChange={(e) => setOther((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />}
                </Field>
                <Field label={t('tw.wizard.materialQty')}>
                  {(p) => <input {...p} className="input" placeholder={t('tw.wizard.materialQtyPh')} value={m.quantity} onChange={(e) => setOther((l) => l.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} />}
                </Field>
                <button type="button" className="btn btn-sm" style={{ alignSelf: 'end' }} onClick={() => setOther((l) => l.filter((_, j) => j !== i))} aria-label={t('common.remove', { name: m.name || t('tw.wizard.materialName', { n: i + 1 }) })}>✕</button>
              </div>
            ))}
            <button type="button" className="btn" onClick={() => setOther((l) => [...l, { name: '', quantity: '' }])}>{t('tw.wizard.materialAdd')}</button>
          </section>

          <PhotoDrop ev={ev} group="material" label={t('tw.wizard.materialPhoto')} optional />
        </>
      );
    }
    case 'rework':
      return (
        <>
          <YesNo label={t('questions.rework')} value={d.rework.needed} onChange={(v) => update('rework', (o) => ({ ...o, needed: v }))} />
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
          {d.rework.needed && (
            <Field label={t('tw.wizard.reworkReason')} error={err('reason')}>
              {(p) => <textarea {...p} className="input" rows={3} value={d.rework.reason} onChange={(e) => update('rework', (o) => ({ ...o, reason: e.target.value }))} />}
            </Field>
          )}
        </>
      );
    case 'signature': {
      const signed = d.evidence.find((e) => e.localId === d.signature.evidenceLocalId);
      return (
        <>
          <Field label={t('tw.wizard.signerName')} error={err('name')}>
            {(p) => <input {...p} className="input input-lg" autoComplete="off" value={d.signature.name} onChange={(e) => update('signature', (o) => ({ ...o, name: e.target.value }))} />}
          </Field>
          {signed ? (
            <div className={`alert ${signed.status === 'done' ? 'alert-ok' : signed.status === 'failed' ? 'alert-bad' : ''} row`} role="status">
              <span>{t(`tw.wizard.signState.${signed.status}`)}</span>
              <span className="spacer" />
              <button type="button" className="btn btn-sm" onClick={() => { ev.remove(signed.localId); update('signature', (o) => ({ ...o, evidenceLocalId: null })); }}>{t('tw.wizard.signAgain')}</button>
            </div>
          ) : (
            <SignaturePad
              onSigned={(file) => {
                const [localId] = ev.add('signature', [file]);
                update('signature', (o) => ({ ...o, evidenceLocalId: localId ?? null }));
              }}
            />
          )}
          {answerError && <p className="field-error" role="alert">{answerError}</p>}
        </>
      );
    }
    case 'result':
    case 'summary':
      return null;
  }
}
