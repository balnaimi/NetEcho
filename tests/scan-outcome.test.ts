import { describe, expect, it } from 'vitest'
import type { Device, HistoryEntry, IpRange, ScanResult } from '../src/shared/types'
import { recordScanOutcome, type ScanStore } from '../src/main/scan-outcome'

class MemoryStore<T> implements ScanStore<T> {
  constructor(public value: T | null = null) {}

  read(): T | null {
    return this.value
  }

  write(next: T): void {
    this.value = next
  }
}

const range: IpRange = {
  from: '192.168.1.1',
  to: '192.168.1.3',
  count: 3,
  family: 'ipv4'
}

const knownDevice: Device = {
  ip: '192.168.1.1',
  mac: 'AA:BB:CC:DD:EE:FF',
  hostname: 'router',
  openPorts: [],
  firstSeen: '2026-12-01T00:00:00.000Z',
  lastSeen: '2026-12-01T00:00:00.000Z',
  vendor: 'Old Vendor',
  label: 'Main router',
  notes: 'Cabinet'
}

const results: ScanResult[] = [
  {
    ip: '192.168.1.1',
    up: true,
    ping: true,
    openPorts: [{ port: 443, service: 'HTTPS' }],
    vendor: 'New Vendor'
  },
  {
    ip: '192.168.1.2',
    up: true,
    ping: false,
    openPorts: [{ port: 22, service: 'SSH' }],
    hostname: 'nas',
    vendor: 'Acme Devices'
  },
  { ip: '192.168.1.3', up: false, ping: false, openPorts: [] }
]

describe('scan outcomes', () => {
  it('merges the device ledger, detects new devices and records history', () => {
    const devices = new MemoryStore<{ devices: Device[] }>({ devices: [knownDevice] })
    const history = new MemoryStore<{ entries: HistoryEntry[] }>({ entries: [] })
    const startedAt = new Date('2026-12-29T00:00:00.000Z')
    const finishedAt = new Date('2026-12-29T00:00:05.000Z')

    const outcome = recordScanOutcome(
      { devices, history },
      { results, range, startedAt, finishedAt, cancelled: false }
    )

    expect(outcome.durationMs).toBe(5000)
    expect(outcome.historyId).toEqual(expect.any(String))
    expect(outcome.newDevices).toEqual([results[1]])

    const stored = devices.read()?.devices ?? []
    expect(stored).toHaveLength(2)
    expect(stored[0]).toMatchObject({
      ip: '192.168.1.1',
      vendor: 'New Vendor',
      label: 'Main router',
      notes: 'Cabinet',
      lastSeen: finishedAt.toISOString()
    })
    expect(stored[1]).toMatchObject({
      ip: '192.168.1.2',
      mac: '',
      hostname: 'nas',
      vendor: 'Acme Devices',
      label: '',
      notes: '',
      firstSeen: finishedAt.toISOString()
    })

    const entries = history.read()?.entries ?? []
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      id: outcome.historyId,
      from: '192.168.1.1',
      to: '192.168.1.3',
      scanned: 3,
      found: 2,
      cancelled: false,
      durationMs: 5000
    })
    expect(entries[0]?.results.map((entry) => entry.ip)).toEqual(['192.168.1.1', '192.168.1.2'])
  })

  it('keeps history when the device store cannot be written', () => {
    const devices: ScanStore<{ devices: Device[] }> = {
      read: () => ({ devices: [] }),
      write: () => {
        throw new Error('disk full')
      }
    }
    const history = new MemoryStore<{ entries: HistoryEntry[] }>({ entries: [] })
    const outcome = recordScanOutcome(
      { devices, history },
      {
        results,
        range,
        startedAt: new Date('2026-12-29T00:00:00.000Z'),
        finishedAt: new Date('2026-12-29T00:00:01.000Z'),
        cancelled: true
      }
    )
    expect(outcome.newDevices).toEqual([])
    expect(outcome.historyId).toEqual(expect.any(String))
    expect(history.read()?.entries[0]?.cancelled).toBe(true)
  })

  it('still reports new devices when history cannot be written', () => {
    const devices = new MemoryStore<{ devices: Device[] }>({ devices: [] })
    const history: ScanStore<{ entries: HistoryEntry[] }> = {
      read: () => ({ entries: [] }),
      write: () => {
        throw new Error('disk full')
      }
    }
    const outcome = recordScanOutcome(
      { devices, history },
      {
        results,
        range,
        startedAt: new Date('2026-12-29T00:00:00.000Z'),
        finishedAt: new Date('2026-12-29T00:00:01.000Z'),
        cancelled: false
      }
    )
    expect(outcome.historyId).toBeNull()
    expect(outcome.newDevices).toHaveLength(2)
  })
})
