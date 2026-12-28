import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { Language } from '../../shared/types'

export const i18nReady = i18n.use(initReactI18next).init({
  resources: {},
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en', 'ar'],
  interpolation: { escapeValue: false },
  returnNull: false,
  react: { useSuspense: false }
})

export function addLocaleBundle(language: Language, bundle: unknown): void {
  i18n.addResourceBundle(language, 'translation', bundle, true, true)
}

export function applyDocumentLanguage(language: Language): void {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  document.title = i18n.t('app.documentTitle')
}

export default i18n
