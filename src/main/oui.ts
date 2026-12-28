import { readFileSync } from 'node:fs'
import type { ScanResult } from '../shared/types'

const databaseCache = new Map<string, ReadonlyMap<string, string>>()

export function normalizeMac(mac: string | undefined): string {
  return (mac ?? '').replace(/[^0-9a-f]/gi, '').toUpperCase()
}

export function ouiPrefix(mac: string | undefined): string | null {
  const normalized = normalizeMac(mac)
  return /^[0-9A-F]{12}$/.test(normalized) ? normalized.slice(0, 6) : null
}

export function loadOuiDatabase(file: string): ReadonlyMap<string, string> {
  const cached = databaseCache.get(file)
  if (cached) return cached
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    const map = new Map<string, string>()
    for (const [prefix, value] of Object.entries(parsed)) {
      if (!/^[0-9A-F]{6}$/i.test(prefix) || typeof value !== 'string') continue
      const vendor = value.split(/\r?\n/, 1)[0]?.trim()
      if (vendor) map.set(prefix.toUpperCase(), vendor)
    }
    databaseCache.set(file, map)
    return map
  } catch {
    const empty = new Map<string, string>()
    databaseCache.set(file, empty)
    return empty
  }
}

export function lookupVendor(
  mac: string | undefined,
  database: ReadonlyMap<string, string>
): string | undefined {
  const prefix = ouiPrefix(mac)
  if (!prefix) return undefined
  const vendor = database.get(prefix)
  if (!vendor || vendor.toLowerCase() === 'private') return undefined
  return vendor
}

export function enrichWithVendor(
  results: ScanResult[],
  database: ReadonlyMap<string, string>
): ScanResult[] {
  for (const result of results) {
    if (!result.up) continue
    const vendor = lookupVendor(result.mac, database)
    if (vendor) result.vendor = vendor
  }
  return results
}
