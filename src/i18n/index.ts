import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from './locales/en.json';

const LANGUAGE_KEY = 'app_language';

// Only include English at startup for fastest app load.
const resources: any = {
  en: { translation: en },
};

const supportedLanguages: { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
  { code: 'pt', label: 'Português' },
  { code: 'ru', label: 'Русский' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'zh', label: '中文' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ar', label: 'العربية' },
  { code: 'bn', label: 'বাংলা' },
];

// Map of loaders to lazily import locale files only when needed.
const languageLoaders: Record<string, () => Promise<any>> = {
  es: () => import('./locales/es.json'),
  fr: () => import('./locales/fr.json'),
  de: () => import('./locales/de.json'),
  it: () => import('./locales/it.json'),
  pt: () => import('./locales/pt.json'),
  ru: () => import('./locales/ru.json'),
  ja: () => import('./locales/ja.json'),
  ko: () => import('./locales/ko.json'),
  zh: () => import('./locales/zh.json'),
  hi: () => import('./locales/hi.json'),
  ar: () => import('./locales/ar.json'),
  bn: () => import('./locales/bn.json'),
};

const initI18n = async () => {
  let savedLanguage = 'en';
  try {
    const lang = await AsyncStorage.getItem(LANGUAGE_KEY);
    if (lang) {
      savedLanguage = lang;
    }
  } catch (error) {
    console.error('Error loading language from storage:', error);
  }

  await i18n.use(initReactI18next).init({
    resources,
    lng: savedLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    compatibilityJSON: 'v3',
  });

  // If saved language is not English, try to load it lazily
  if (savedLanguage !== 'en') {
    await loadLanguage(savedLanguage);
  }
};

const loadLanguage = async (lang: string) => {
  try {
    if (i18n.hasResourceBundle(lang, 'translation')) {
      return;
    }
    const loader = languageLoaders[lang];
    if (!loader) return;
    const module = await loader();
    const translations = module?.default || module;
    i18n.addResourceBundle(lang, 'translation', translations, true, true);
  } catch (err) {
    console.warn('Failed to load language', lang, err);
  }
};

const changeAppLanguage = async (lang: string) => {
  try {
    if (!i18n.hasResourceBundle(lang, 'translation')) {
      await loadLanguage(lang);
    }
    await i18n.changeLanguage(lang);
    await AsyncStorage.setItem(LANGUAGE_KEY, lang);
  } catch (err) {
    console.error('Error changing language:', err);
  }
};

initI18n();

export default i18n;
export { supportedLanguages, changeAppLanguage };
