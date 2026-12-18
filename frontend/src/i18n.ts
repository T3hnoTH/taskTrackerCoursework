import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import uk from './locales/uk';

export const LANG_STORAGE_KEY = 'coursework.lang';

const stored = localStorage.getItem(LANG_STORAGE_KEY);

void i18n.use(initReactI18next).init({
  resources: { en, uk },
  lng: stored === 'uk' || stored === 'en' ? stored : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

i18n.on('languageChanged', (language) => {
  localStorage.setItem(LANG_STORAGE_KEY, language);
  document.documentElement.lang = language;
});

document.documentElement.lang = i18n.language;

export default i18n;
