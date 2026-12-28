import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { localeBundleSchema, languageSchema } from '../shared/schemas'
import type { Language, LocaleBundle } from '../shared/types'
import { getLocalesDir } from './paths'

export function isLanguage(value: unknown): value is Language {
  return languageSchema.safeParse(value).success
}

export async function loadLocaleBundle(language: Language): Promise<LocaleBundle> {
  const parsedLanguage = languageSchema.parse(language)
  const file = path.join(getLocalesDir(), `${parsedLanguage}.json`)
  const raw = await readFile(file, 'utf8')
  const parsed: unknown = JSON.parse(raw)
  const bundle = localeBundleSchema.parse(parsed)
  if (Object.keys(bundle).length === 0) throw new Error('LOCALE_EMPTY')
  return bundle
}
