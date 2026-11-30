import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

// Static imports (Vite compatible)
import en from './locales/en.json';
import fa from './locales/fa.json';
import de from './locales/de.json';
import ar from './locales/ar.json';
import tr from './locales/tr.json';

const resources = {
  en: { translation: en },
  fa: { translation: fa },
  de: { translation: de },
  ar: { translation: ar },
  tr: { translation: tr },
};

console.log('📦 i18n resources loaded:', Object.keys(resources));

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  })
  .then(() => {
    console.log('✅ i18n initialized, language:', i18n.language);
    console.log('🔍 Test key "landing.button":', i18n.t('landing.button'));
  });

export default i18n;