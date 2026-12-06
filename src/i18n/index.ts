import { initReactI18next } from 'react-i18next'

import i18n from 'i18next'

import en from './messages/en.json'
import ptBR from './messages/pt-BR.json'

export const LOCALES = ['en', 'pt-BR'] as const
export type Locale = (typeof LOCALES)[number]

const STORAGE_KEY = 'chegou.locale'

export function readStoredLocale(): Locale {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw === 'pt-BR' ? 'pt-BR' : 'en'
  } catch {
    return 'en'
  }
}

export function changeLocale(locale: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    /* ignore quota / private mode */
  }
  document.documentElement.lang = locale === 'pt-BR' ? 'pt-BR' : 'en'
  return i18n.changeLanguage(locale)
}

const initial = typeof localStorage !== 'undefined' ? readStoredLocale() : 'en'

void i18n.use(initReactI18next).init({
  resources: {
    en: en as typeof en,
    'pt-BR': ptBR as typeof ptBR,
  },
  lng: initial,
  fallbackLng: 'en',
  defaultNS: 'common',
  interpolation: { escapeValue: false },
})

if (typeof document !== 'undefined') {
  document.documentElement.lang = initial === 'pt-BR' ? 'pt-BR' : 'en'
}

/** Non-hook translator for plain modules; reads the active locale at call time. */
export function translate(key: string, options?: Record<string, unknown>): string {
  return options ? i18n.t(key, options) : i18n.t(key)
}

export default i18n
