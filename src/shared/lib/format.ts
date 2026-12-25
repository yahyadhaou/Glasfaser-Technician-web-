import { useTranslation } from 'react-i18next';

/** Locale-aware formatters bound to the current UI language. Dates come as UTC ISO strings and are shown in local time. */
export function useFormat() {
  const { i18n } = useTranslation();
  const lang: 'de' | 'en' = i18n.language === 'en' ? 'en' : 'de';
  const loc = lang === 'en' ? 'en-GB' : 'de-DE';
  const dt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, o);
  const time = dt({ hour: '2-digit', minute: '2-digit' });
  const dayLong = dt({ weekday: 'long', day: 'numeric', month: 'long' });
  const num = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 });
  return {
    lang,
    time: (iso: string) => time.format(new Date(iso)),
    dayLong: (iso: string) => dayLong.format(new Date(iso)),
    num: (n: number) => num.format(n),
    /** Picks the right language from a {de, en} object. */
    text: (v: { de: string; en: string }) => v[lang],
  };
}

/** One-line address as shown on cards and used for navigation. */
export const addressLine = (a: { street: string; houseNumber: string; postcode: string; city: string }) =>
  `${a.street} ${a.houseNumber}, ${a.postcode} ${a.city}`;

/** Opens turn-by-turn navigation in the phone's or browser's map app. */
export const mapsUrl = (a: { street: string; houseNumber: string; postcode: string; city: string }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addressLine(a))}`;
