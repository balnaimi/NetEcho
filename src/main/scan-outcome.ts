import type { Device, HistoryEntry, IpRange, ScanResult } from '../shared/types'
import { addHistoryEntry, createHistoryEntry, mergeDevices } from './library'

export interface ScanStore<T> {
  read(): T | null
  write(value: T): void
}

export interface ScanLibraryStores {
  devices: ScanStore<{ devices: Device[] }>
  history: ScanStore<{ entries: HistoryEntry[] }>
}

export interface ScanOutcomeInput {
  results: readonly ScanResult[]
  range: IpRange
  startedAt: Date
  finishedAt: Date
  cancelled: boolean
}

export interface ScanOutcome {
  historyId: string | null
  newDevices: ScanResult[]
  durationMs: number
}

export function recordScanOutcome(stores: ScanLibraryStores, input: ScanOutcomeInput): ScanOutcome {
  const finishedIso = input.finishedAt.toISOString()
  const durationMs = Math.max(0, input.finishedAt.getTime() - input.startedAt.getTime())
  const online = input.results.filter((result) => result.up)
  let newDevices: ScanResult[]
  let historyId: string | null

  try {
    const deviceData = stores.devices.read() ?? { devices: [] }
    const known = new Set(deviceData.devices.map((device) => device.ip))
    newDevices = online.filter((result) => !known.has(result.ip))
    stores.devices.write({
      devices: mergeDevices(deviceData.devices, online, finishedIso)
    })
  } catch {
    newDevices = []
  }

  try {
    const entry = createHistoryEntry({
      at: finishedIso,
      from: input.range.from,
      to: input.range.to,
      scanned: input.results.length,
      results: online,
      cancelled: input.cancelled,
      durationMs
    })
    const history = stores.history.read() ?? { entries: [] }
    stores.history.write({ entries: addHistoryEntry(history.entries, entry) })
    historyId = entry.id
  } catch {
    historyId = null
  }

  return { historyId, newDevices, durationMs }
}
