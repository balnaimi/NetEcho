import { randomUUID } from 'node:crypto'
import type { Device, HistoryEntry, ScanResult } from '../shared/types'

export const MAX_HISTORY_ENTRIES = 100
export const MAX_DEVICES = 5000

export function mergeDevices(
  existing: readonly Device[],
  results: readonly ScanResult[],
  now: string
): Device[] {
  const devices = new Map<string, Device>()
  for (const device of existing) devices.set(device.ip, device)

  for (const result of results) {
    if (!result.up) continue
    const known = devices.get(result.ip)
    if (known) {
      devices.set(result.ip, {
        ...known,
        lastSeen: now,
        mac: result.mac || known.mac,
        hostname: result.hostname || known.hostname,
        vendor: result.vendor || known.vendor,
        openPorts: result.openPorts
      })
    } else {
      devices.set(result.ip, {
        ip: result.ip,
        mac: result.mac || '',
        hostname: result.hostname || '',
        vendor: result.vendor || '',
        openPorts: result.openPorts,
        firstSeen: now,
        lastSeen: now,
        label: '',
        notes: ''
      })
    }
  }

  const merged = Array.from(devices.values())
  if (merged.length <= MAX_DEVICES) return merged
  return merged
    .sort((left, right) => right.lastSeen.localeCompare(left.lastSeen))
    .slice(0, MAX_DEVICES)
}

export interface HistoryInput {
  at: string
  from: string
  to: string
  scanned: number
  results: readonly ScanResult[]
  cancelled: boolean
  durationMs: number
}

export function createHistoryEntry(input: HistoryInput): HistoryEntry {
  const online = input.results.filter((result) => result.up)
  return {
    id: randomUUID(),
    at: input.at,
    from: input.from,
    to: input.to,
    scanned: input.scanned,
    found: online.length,
    results: online,
    cancelled: input.cancelled,
    durationMs: input.durationMs
  }
}

export function addHistoryEntry(
  entries: readonly HistoryEntry[],
  entry: HistoryEntry
): HistoryEntry[] {
  return [entry, ...entries].slice(0, MAX_HISTORY_ENTRIES)
}
