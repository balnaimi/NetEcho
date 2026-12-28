import { describe, expect, it } from 'vitest'
import type { Device, ScanResult } from '../src/shared/types'
import {
  addHistoryEntry,
  createHistoryEntry,
  mergeDevices,
  type HistoryInput
} from '../src/main/library'

const now = '2026-12-29T00:00:00.000Z'

const online: ScanResult = {
  ip: '192.168.1.10',
  up: true,
  ping: true,
  openPorts: [{ port: 22, service: 'SSH' }],
  hostname: 'workstation',
  vendor: 'Acme Devices'
}

describe('device ledger', () => {
  it('adds new responsive devices and ignores offline results', () => {
    const devices = mergeDevices(
      [],
      [online, { ip: '192.168.1.11', up: false, ping: false, openPorts: [] }],
      now
    )
    expect(devices).toEqual([
      {
        ip: '192.168.1.10',
        mac: '',
        hostname: 'workstation',
        openPorts: [{ port: 22, service: 'SSH' }],
        firstSeen: now,
        lastSeen: now,
        vendor: 'Acme Devices',
        label: '',
        notes: ''
      }
    ])
  })

  it('updates a known device while preserving earlier identity data', () => {
    const existing: Device[] = [
      {
        ip: '192.168.1.10',
        mac: 'AA:BB:CC:DD:EE:FF',
        hostname: 'workstation',
        openPorts: [],
        firstSeen: '2026-12-01T00:00:00.000Z',
        lastSeen: '2026-12-01T00:00:00.000Z',
        vendor: 'Old Vendor',
        label: 'Office workstation',
        notes: 'Finance desk'
      }
    ]
    const [device] = mergeDevices(
      existing,
      [
        {
          ...online,
          mac: '11:22:33:44:55:66',
          hostname: undefined,
          vendor: 'New Vendor',
          openPorts: []
        }
      ],
      now
    )
    expect(device).toMatchObject({
      mac: '11:22:33:44:55:66',
      hostname: 'workstation',
      vendor: 'New Vendor',
      label: 'Office workstation',
      notes: 'Finance desk',
      firstSeen: '2026-12-01T00:00:00.000Z',
      lastSeen: now
    })
  })

  it('keeps a known vendor when a later scan has no vendor information', () => {
    const existing: Device[] = [
      {
        ip: '192.168.1.10',
        mac: 'AA:BB:CC:DD:EE:FF',
        hostname: 'workstation',
        openPorts: [],
        firstSeen: '2026-12-01T00:00:00.000Z',
        lastSeen: '2026-12-01T00:00:00.000Z',
        vendor: 'Old Vendor',
        label: 'Office workstation',
        notes: 'Finance desk'
      }
    ]
    const [device] = mergeDevices(existing, [{ ...online, vendor: undefined }], now)
    expect(device?.vendor).toBe('Old Vendor')
  })
})

describe('scan history', () => {
  const input: HistoryInput = {
    at: now,
    from: '192.168.1.1',
    to: '192.168.1.254',
    scanned: 254,
    results: [online, { ip: '192.168.1.11', up: false, ping: false, openPorts: [] }],
    cancelled: false,
    durationMs: 3200
  }

  it('stores only online devices and a generated id', () => {
    const entry = createHistoryEntry(input)
    expect(entry.id.length).toBeGreaterThan(8)
    expect(entry.found).toBe(1)
    expect(entry.results).toHaveLength(1)
    expect(entry.cancelled).toBe(false)
    expect(entry.durationMs).toBe(3200)
  })

  it('prepends entries and keeps only the latest hundred', () => {
    const entries = Array.from({ length: 100 }, (_, index) =>
      createHistoryEntry({ ...input, at: new Date(Date.UTC(2026, 0, 1 + index)).toISOString() })
    )
    const latest = createHistoryEntry(input)
    const next = addHistoryEntry(entries, latest)
    expect(next).toHaveLength(100)
    expect(next[0]?.id).toBe(latest.id)
    expect(next).not.toContain(entries[99])
  })
})
