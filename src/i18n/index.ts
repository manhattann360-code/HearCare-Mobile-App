import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import sw from './sw.json';

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    compatibilityJSON: 'v4',
    resources: {
      en: { translation: en },
      sw: { translation: sw },
    },
    lng: 'en',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
} else {
  i18n.addResourceBundle('en', 'translation', en, true, true);
  i18n.addResourceBundle('sw', 'translation', sw, true, true);
}

export default i18n;
