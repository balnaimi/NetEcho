import type { TFunction } from 'i18next'
import type { Language, ScanResult } from '../../../shared/types'
import { compareIpAddresses } from '../../../shared/ip'

export { compareIpAddresses }

export function localeFor(language: Language): string {
  return language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'
}

export function formatDateTime(iso: string | undefined, language: Language): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(localeFor(language), {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}

export function formatDate(iso: string | undefined, language: Language): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(localeFor(language), { dateStyle: 'medium' }).format(date)
}

export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(localeFor(language)).format(value)
}

export function formatDuration(ms: number, t: TFunction): string {
  const safe = Math.max(0, ms)
  const minutes = Math.floor(safe / 60_000)
  const seconds = Math.floor((safe % 60_000) / 1000)
  if (minutes > 0) {
    return t('common.durationMinutesSeconds', {
      minutes,
      seconds: String(seconds).padStart(2, '0')
    })
  }
  return t('common.durationSeconds', { seconds: (safe / 1000).toFixed(1) })
}

export function formatClock(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatInterval(minutes: number, language: Language): string {
  const locale = localeFor(language)
  if (Number.isInteger(minutes / 60)) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'hour',
      unitDisplay: 'long'
    }).format(minutes / 60)
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'long'
  }).format(minutes)
}

export function resultMethods(result: ScanResult): Array<'ping' | 'ports'> {
  const methods: Array<'ping' | 'ports'> = []
  if (result.ping) methods.push('ping')
  if (result.openPorts.length > 0) methods.push('ports')
  return methods
}

export function matchesResult(result: ScanResult, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    result.ip,
    result.hostname ?? '',
    result.mac ?? '',
    result.vendor ?? '',
    ...result.openPorts.flatMap((entry) => [String(entry.port), entry.service])
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}
