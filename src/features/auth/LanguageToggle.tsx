'use client';

import { useTranslation } from 'react-i18next';
import { setLocale, type AppLocale } from '@/shared/i18n';
import { useSession } from './session';

/** DE · EN switch. Signed in, the choice is saved on the user; before sign-in only on this device. */
export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const { state, setUserLocale } = useSession();
  const set = (l: AppLocale) => (state.status === 'signedIn' ? void setUserLocale(l).catch(() => undefined) : setLocale(l));
  return (
    <div role="group" aria-label={t('language.label')} className={`lang ${compact ? 'lang-compact' : ''}`}>
      {(['de', 'en'] as const).map((l) => (
        <button key={l} type="button" aria-pressed={i18n.language === l} onClick={() => set(l)} lang={l} title={t(`language.${l}`)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
