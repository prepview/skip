import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';

/**
 * Version 1 ships in English only. All text still lives in locales/en.json and is read
 * through t(), so adding a language later means adding a file here, not touching screens.
 */
// eslint-disable-next-line import/no-named-as-default-member -- i18next's documented set-up call
i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/**
 * Locale for formatting dates and numbers. An English-speaking phone keeps its own regional
 * habits (en-US, en-GB, en-IE). Any other phone gets British English, so dates stay in the
 * app's language and read day-first, as they do across Europe.
 */
export function dateLocale(): string {
  const device = getLocales()[0];
  return device?.languageCode === 'en' && device.languageTag ? device.languageTag : 'en-GB';
}

export default i18n;
