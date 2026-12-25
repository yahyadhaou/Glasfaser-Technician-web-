import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import sharedDe from '@glasfaser/i18n/de.json';
import sharedEn from '@glasfaser/i18n/en.json';
import appDe from './de.json';
import appEn from './en.json';

/**
 * Texts = shared platform catalogue (statuses, reasons, questions, login…) + this app's own
 * catalogue under the `tw` key, so the two never overwrite each other.
 */
export type AppLocale = 'de' | 'en';
const LOCALE_KEY = 'glasfaser.locale';

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { de: { translation: { ...sharedDe, ...appDe } }, en: { translation: { ...sharedEn, ...appEn } } },
    lng: 'de',
    fallbackLng: 'de',
    supportedLngs: ['de', 'en'],
    interpolation: { escapeValue: false },
  });
}

/** Language before sign-in: last choice on this device, else the browser language, else German. */
export function initialLocale(): AppLocale {
  const stored = window.localStorage.getItem(LOCALE_KEY);
  if (stored === 'de' || stored === 'en') return stored;
  return window.navigator.language.toLowerCase().startsWith('en') ? 'en' : 'de';
}

export function setLocale(locale: AppLocale) {
  void i18n.changeLanguage(locale);
  window.localStorage.setItem(LOCALE_KEY, locale);
  document.documentElement.lang = locale;
}

export const currentLocale = (): AppLocale => (i18n.language === 'en' ? 'en' : 'de');

export default i18n;
