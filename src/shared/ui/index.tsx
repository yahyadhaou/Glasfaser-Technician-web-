'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '@/shared/api/client';

/** Label + control + hint + error, wired for screen readers. The control gets its props from the render function. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy })}
      {hint && <span id={`${id}-h`} className="hint">{hint}</span>}
      {error && <span id={`${id}-e`} className="field-error" role="alert">{error}</span>}
    </div>
  );
}

export function LoadState({ isPending, error, onRetry, children }: { isPending: boolean; error: unknown; onRetry: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  if (isPending) return <div className="muted pad" aria-busy="true">{t('app.loading')}</div>;
  if (error)
    return (
      <div className="alert alert-bad row" role="alert">
        <span>{t('common.loadError')}</span>
        <button type="button" className="btn btn-sm" onClick={onRetry}>{t('common.retry')}</button>
      </div>
    );
  return <>{children}</>;
}

/** A short confirmation at the bottom of the screen. Polite live region; closes itself. */
export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => done.current(), 6000);
    return () => clearTimeout(t);
  }, [text]);
  return <div className="toast" role="status">{text}</div>;
}

/** Turns any thrown error into one sentence for the user. Unknown codes fall back to a generic text. */
export function useErrorText() {
  const { t } = useTranslation();
  return (e: unknown): string => {
    if (!isApiError(e)) return t('common.saveError');
    const key = `tw.errors.${e.code}`;
    const text = t(key);
    return text === key ? t('common.saveError') : text;
  };
}
