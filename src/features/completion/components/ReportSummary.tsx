'use client';

import { useTranslation } from 'react-i18next';
import { useFormat } from '@/shared/lib/format';
import { bookedPositions, toCompletionRequest, type Catalog, type Draft, type Questions, type ResultOption, type Step } from '../model';

type Props = {
  draft: Draft;
  questions: Questions;
  catalog: Catalog;
  result: ResultOption | null;
  version: number;
  steps: Step[];
  onEdit: (step: Step) => void;
};

/**
 * Read-only overview of everything entered, shown on "Prüfen und abschließen".
 * Built from toCompletionRequest(), so it shows exactly what will be sent to the office.
 */
export function ReportSummary({ draft, questions, catalog, result, version, steps, onEdit }: Props) {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const lang = i18n.language === 'en' ? 'en' : 'de';
  const { answers: a } = toCompletionRequest(draft, questions, version, catalog);
  const photos = (group: string) => draft.evidence.filter((e) => e.group === group && e.status === 'done').length;
  const withPhotos = (text: string, group: string) => {
    const n = photos(group);
    return n ? `${text} · ${t('tw.photos.count', { count: n })}` : text;
  };
  const yes = t('common.yes');
  const no = t('common.no');

  const details = (q: Step): string[] => {
    switch (q) {
      case 'result':
        return result ? [`${result.name[lang]} · ${result.ref}`] : [];
      case 'summary':
        return [];
      case 'gfta':
        if (!a.gfta) return [];
        return [a.gfta.done ? withPhotos(`${yes} · ${t('tw.summary.pieces', { count: a.gfta.count })}${a.gfta.locations.length ? ` · ${a.gfta.locations.join(', ')}` : ''}`, 'gfta') : no];
      case 'splice':
        if (!a.splice) return [];
        return [a.splice.done ? withPhotos(`${yes} · ${t('tw.summary.splices', { count: a.splice.count })} · ${a.splice.minutes} min`, 'splice') : no];
      case 'collectionPoint':
        if (!a.collectionPoint) return [];
        return [a.collectionPoint.done ? withPhotos(`${yes} · ${a.collectionPoint.location}`, 'collectionPoint') : no];
      case 'ont':
        if (!a.ont) return [];
        return [a.ont.done ? `${yes} · SN ${a.ont.serial}` : no];
      case 'material': {
        if (!a.material) return [];
        const lines = [
          ...bookedPositions(draft, catalog).map((p) => `${p.item.ref} · ${p.item.name[lang]}: ${f.num(p.quantity)} ${t(`units.${p.item.unit}`)}`),
          ...a.material.other.map((m) => `${m.name}: ${m.quantity}`),
        ];
        const n = photos('material');
        if (n) lines.push(t('tw.photos.count', { count: n }));
        return lines.length ? lines : [t('tw.summary.nothingBooked')];
      }
      case 'rework':
        if (!a.rework) return [];
        return [a.rework.needed ? `${yes} · ${a.rework.reason}` : no];
      case 'signature':
        return a.signature ? [t('tw.summary.signedBy', { name: a.signature.name })] : [];
    }
  };

  return (
    <section className="field" aria-labelledby="summary-title">
      <span id="summary-title">{t('tw.summary.title')}</span>
      <div className="readonly-field" role="group" aria-labelledby="summary-title">
        <dl>
          {steps.map((q) => {
            const lines = details(q);
            return (
              <div key={q} className="ro-row" data-answered={lines.length > 0}>
                <dt>
                  <span className="check-dot" aria-hidden="true">{lines.length ? '✓' : '–'}</span>
                  {(q === 'result' ? t('tw.result.title') : t(`questions.${q}`))}
                </dt>
                <dd>
                  {lines.length ? lines.map((l) => <div key={l}>{l}</div>) : <span className="sub">{t('tw.wizard.skipped')}</span>}
                </dd>
                <button type="button" className="link-btn" onClick={() => onEdit(q)} aria-label={t('tw.summary.editStep', { step: (q === 'result' ? t('tw.result.title') : t(`questions.${q}`)) })}>
                  {t('tw.summary.edit')}
                </button>
              </div>
            );
          })}
        </dl>
      </div>
      <span className="hint">{t('tw.summary.hint')}</span>
    </section>
  );
}
