import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { COMMON_PORTS } from '../src/main/ports'
import { SCAN_LIMITS } from '../src/shared/constants'

type Tree = Record<string, string>

const root = process.cwd()
const english = JSON.parse(
  readFileSync(path.join(root, 'public/locales/en.json'), 'utf8')
) as Record<string, unknown>
const arabic = JSON.parse(
  readFileSync(path.join(root, 'public/locales/ar.json'), 'utf8')
) as Record<string, unknown>

function flatten(value: unknown, prefix = ''): Tree {
  const output: Tree = {}
  if (Array.isArray(value)) {
    value.forEach((entry, index) => {
      Object.assign(output, flatten(entry, `${prefix}[${index}]`))
    })
    return output
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key
      Object.assign(output, flatten(nested, nextPrefix))
    }
    return output
  }
  output[prefix] = String(value)
  return output
}

const englishKeys = flatten(english)
const arabicKeys = flatten(arabic)
const arabicPattern = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/

function sourceText(directory: string): string {
  let result = ''
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry)
    if (statSync(full).isDirectory()) result += sourceText(full)
    else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      result += readFileSync(full, 'utf8')
    }
  }
  return result
}

describe('external localization files', () => {
  it('have the same keys and non-empty values in both languages', () => {
    expect(Object.keys(arabicKeys).sort()).toEqual(Object.keys(englishKeys).sort())
    for (const [key, value] of Object.entries(englishKeys)) {
      expect(value.trim(), key).not.toBe('')
      expect(arabicKeys[key]?.trim(), key).not.toBe('')
    }
  })

  it('keeps Arabic out of English and ships a genuine Arabic bundle', () => {
    expect(arabicPattern.test(JSON.stringify(english))).toBe(false)
    expect(arabicPattern.test(JSON.stringify(arabic))).toBe(true)
  })

  it('labels every probed service in both languages', () => {
    for (const entry of COMMON_PORTS) {
      expect(englishKeys[`services.${entry.port}`], `English service ${entry.port}`).toBeTruthy()
      expect(arabicKeys[`services.${entry.port}`], `Arabic service ${entry.port}`).toBeTruthy()
    }
  })

  it('keeps section arrays aligned between languages', () => {
    for (const key of [
      'site.hero.points',
      'site.trust',
      'site.features.items',
      'site.preview.bullets',
      'site.how.steps',
      'site.download.requirements',
      'site.release.highlights',
      'site.faq.items',
      'guide.sections'
    ]) {
      const enEntries = Object.keys(englishKeys).filter((entry) => entry.startsWith(`${key}[`))
      const arEntries = Object.keys(arabicKeys).filter((entry) => entry.startsWith(`${key}[`))
      expect(arEntries.length, key).toBe(enEntries.length)
    }
    expect(SCAN_LIMITS.maxHosts).toBe(65_536)
  })

  it('covers every literal translation key used by the app and site', () => {
    const files = ['src/renderer/src', 'site/src']
    const keys = new Set<string>()
    for (const directory of files) {
      const content = sourceText(path.join(root, directory))
      for (const match of content.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) {
        if (match[1]) keys.add(match[1])
      }
    }
    expect(keys.size).toBeGreaterThan(100)
    for (const key of keys) {
      const exists = (bundle: Tree): boolean =>
        bundle[key] !== undefined ||
        Object.keys(bundle).some((entry) => entry.startsWith(`${key}[`))
      expect(exists(englishKeys), `missing English key ${key}`).toBe(true)
      expect(exists(arabicKeys), `missing Arabic key ${key}`).toBe(true)
    }
  })

  it('covers dynamic page, theme, scan-error and service keys', () => {
    for (const page of ['scan', 'devices', 'history', 'settings', 'guide', 'about']) {
      for (const field of ['title', 'subtitle']) {
        expect(englishKeys[`topbar.${page}.${field}`]).toBeDefined()
        expect(arabicKeys[`topbar.${page}.${field}`]).toBeDefined()
      }
    }
    for (const theme of ['system', 'light', 'dark']) {
      expect(englishKeys[`theme.${theme}`]).toBeDefined()
      expect(arabicKeys[`theme.${theme}`]).toBeDefined()
    }
    for (const mode of ['simple', 'advanced']) {
      expect(englishKeys[`mode.${mode}`]).toBeDefined()
      expect(arabicKeys[`mode.${mode}`]).toBeDefined()
    }
    expect(englishKeys['mode.label']).toBeDefined()
    expect(arabicKeys['mode.label']).toBeDefined()
    for (const code of [
      'INVALID_RANGE',
      'FAMILY_MISMATCH',
      'RANGE_TOO_LARGE',
      'INVALID_REQUEST',
      'SCAN_BUSY',
      'SCAN_FAILED',
      'UPDATE_CHECK_FAILED',
      'SETTINGS_SAVE_FAILED',
      'LOCALE_LOAD_FAILED',
      'GENERIC',
      'SAVE_FAILED',
      'INVALID_EXTERNAL_URL',
      'NOT_FOUND',
      'NO_MAC',
      'SEND_FAILED'
    ]) {
      expect(englishKeys[`errors.${code}`]).toBeDefined()
      expect(arabicKeys[`errors.${code}`]).toBeDefined()
    }
    expect(englishKeys['scan.rangeRequired']).toBeDefined()
    expect(arabicKeys['scan.rangeRequired']).toBeDefined()
  })

  it('provides notification and schedule copy for the main process and interface', () => {
    for (const key of [
      'notifications.newDeviceTitle',
      'notifications.newDevicesTitle',
      'notifications.newDeviceBody',
      'notifications.newDevicesBody',
      'notifications.moreDevices',
      'settings.scheduleEnable',
      'settings.scheduleStatus',
      'settings.scheduleRangeRequired',
      'deviceDetails.identitySection',
      'deviceDetails.wakeHint'
    ]) {
      expect(englishKeys[key], `missing English key ${key}`).toBeDefined()
      expect(arabicKeys[key], `missing Arabic key ${key}`).toBeDefined()
    }
  })
})
