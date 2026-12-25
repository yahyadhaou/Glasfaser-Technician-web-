'use client';

import { useId, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Group } from './api';
import { ACCEPTED_TYPES, type EvidenceApi } from './useEvidence';

/** Drop zone + file picker + camera (on phones `capture` opens the camera) with upload tiles. */
/** min: photos the step needs (shown as "x of min"). optional: marks the photos as not required. */
export function PhotoDrop({ ev, group, label, min = 0, optional = false }: { ev: EvidenceApi; group: Group; label: string; min?: number; optional?: boolean }) {
  const { t } = useTranslation();
  const inputId = useId();
  const [over, setOver] = useState(false);
  const mine = ev.items.filter((i) => i.group === group);
  const done = mine.filter((i) => i.status === 'done').length;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) ev.add(group, e.dataTransfer.files);
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <strong>{label}</strong>
        {optional && <span className="sub">{t('tw.wizard.optional')}</span>}
        <span className={`pill ${min && done < min ? 'pill-warn' : 'pill-grey'}`}>{min ? t('tw.photos.countMin', { done, min }) : t('tw.photos.count', { count: done })}</span>
      </div>
      <label
        htmlFor={inputId}
        className="drop"
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
        <span><b>{t('tw.photos.drop')}</b> {t('tw.photos.or')} <u>{t('tw.photos.choose')}</u></span>
        <span className="sub">{t('tw.photos.types')}</span>
      </label>
      <input
        id={inputId}
        className="sr-only"
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        capture="environment"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) ev.add(group, e.target.files);
          e.target.value = '';
        }}
      />
      {mine.length > 0 && (
        <ul className="tiles" aria-label={label}>
          {mine.map((i) => {
            const src = ev.preview(i.localId);
            return (
              <li key={i.localId} className="tile" data-status={i.status}>
                {src ? <img src={src} alt="" /> : <span className="tile-doc" aria-hidden="true">{i.name.split('.').pop()?.toUpperCase()}</span>}
                <span className="tile-name">{i.name}</span>
                <span className="tile-state" role={i.status === 'failed' || i.status === 'rejected' ? 'alert' : undefined}>{t(`tw.photos.state.${i.status}`)}</span>
                <span className="row" style={{ gap: 4 }}>
                  {i.status === 'failed' && ev.canRetry(i.localId) && (
                    <button type="button" className="btn btn-sm" onClick={() => ev.retry(i.localId)}>{t('common.retry')}</button>
                  )}
                  <button type="button" className="btn btn-sm" onClick={() => ev.remove(i.localId)} aria-label={t('common.remove', { name: i.name })}>✕</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
