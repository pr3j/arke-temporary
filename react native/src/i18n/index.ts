// src/i18n/index.ts
//
// Reuses the exact same JSON translation files as web (copied verbatim
// into src/i18n/locales/ — see that directory's contents; nothing
// re-authored) and the same underlying library web already uses
// (i18next/react-i18next), unlike the Flutter port which had to move to a
// different library (easy_localization) entirely. This is the one part of
// this whole rebuild where "port" really does mean "reuse directly."
//
// RTL note (fa/ar — see App.tsx's `l.rtl` flag on web): React Native's RTL
// story is more involved than either web (`dir="rtl"` + CSS logical
// properties) or Flutter (`Directionality`/`*Directional` widgets, both
// already handled per-widget in the Flutter port without touching the OS).
// RN's layout mirroring is controlled by `I18nManager.forceRTL()`, which
// requires an app reload to take effect and flips *all* `flexDirection:
// 'row'` layouts automatically — there's no "just this widget" opt-in.
// Not solved here (this file only wires up string translation); worth its
// own deliberate pass once screens are being built, using
// `I18nManager.isRTL` to decide whether a fa/ar selection needs a restart
// prompt, similar to how many production RN apps handle this.

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

import en from './locales/en.json';
import de from './locales/de.json';
import tr from './locales/tr.json';
import fa from './locales/fa.json';
import ar from './locales/ar.json';

export const SUPPORTED_LANGUAGES = ['en', 'de', 'tr', 'fa', 'ar'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** fa/ar render right-to-left — see this file's header for why RN's RTL
 * handling can't just live here the way it does in the web/Flutter i18n
 * setup. Exported so whatever screen handles the language picker can
 * decide when to prompt for a restart. */
export const RTL_LANGUAGES: SupportedLanguage[] = ['fa', 'ar'];

const resources = {
  en: { translation: en },
  de: { translation: de },
  tr: { translation: tr },
  fa: { translation: fa },
  ar: { translation: ar },
};

function detectDeviceLanguage(): SupportedLanguage {
  const deviceCode = Localization.getLocales()[0]?.languageCode ?? 'en';
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(deviceCode) ? (deviceCode as SupportedLanguage) : 'en';
}

i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // not rendering into HTML, no escaping needed
  compatibilityJSON: 'v4',
});

export default i18n;
