import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

export type SiteLanguage = 'en' | 'ar'
export const SITE_LANGUAGE_KEY = 'nete-echo:site-language'

const loaded = new Set<SiteLanguage>()

export const siteI18n = i18next.createInstance()

export async function fetchLocaleBundle(language: SiteLanguage): Promise<Record<string, unknown>> {
  const url = new URL(`./locales/${language}.json`, document.baseURI)
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`LOCALE_${response.status}`)
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('LOCALE_INVALID')
  }
  return payload as Record<string, unknown>
}

export function readLanguagePreference(): SiteLanguage {
  try {
    return localStorage.getItem(SITE_LANGUAGE_KEY) === 'ar' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLanguagePreference(language: SiteLanguage): void {
  try {
    localStorage.setItem(SITE_LANGUAGE_KEY, language)
  } catch {
    // The language still applies for the current session.
  }
}

export async function initializeSiteI18n(
  preferred: SiteLanguage
): Promise<{ language: SiteLanguage; fellBack: boolean }> {
  const english = await fetchLocaleBundle('en')
  loaded.add('en')
  const resources: Record<string, { translation: Record<string, unknown> }> = {
    en: { translation: english }
  }
  let language: SiteLanguage = 'en'
  let fellBack = false
  if (preferred === 'ar') {
    try {
      resources.ar = { translation: await fetchLocaleBundle('ar') }
      loaded.add('ar')
      language = 'ar'
    } catch {
      fellBack = true
    }
  }
  await siteI18n.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: 'en',
    supportedLngs: ['en', 'ar'],
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false }
  })
  return { language, fellBack }
}

export async function changeSiteLanguage(language: SiteLanguage): Promise<void> {
  if (!loaded.has(language)) {
    siteI18n.addResourceBundle(
      language,
      'translation',
      await fetchLocaleBundle(language),
      true,
      true
    )
    loaded.add(language)
  }
  await siteI18n.changeLanguage(language)
}

export function applySiteDocumentLanguage(language: SiteLanguage): void {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  document.title = siteI18n.t('site.meta.title')
  const description = document.querySelector('meta[name="description"]')
  if (description) description.setAttribute('content', siteI18n.t('site.meta.description'))
}
