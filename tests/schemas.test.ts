import { describe, expect, it } from 'vitest'
import {
  deviceMetadataRequestSchema,
  devicesFileSchema,
  scanResultSchema,
  settingsPatchSchema,
  settingsSchema
} from '../src/shared/schemas'

describe('stored data migration', () => {
  it('adds schedule and Simple-mode defaults to settings saved by an older version', () => {
    const parsed = settingsSchema.parse({
      language: 'en',
      theme: 'dark',
      portMode: 'fast',
      resolveHostnames: true,
      timeoutMs: 700,
      concurrency: 48
    })
    expect(parsed).toMatchObject({
      uiMode: 'simple',
      scheduleEnabled: false,
      scheduleIntervalMinutes: 60,
      scheduleFrom: '',
      scheduleTo: '',
      notifyNewDevices: true
    })
  })

  it('adds vendor and label defaults to devices saved by an older version', () => {
    const parsed = devicesFileSchema.parse({
      devices: [
        {
          ip: '192.168.1.10',
          mac: 'AA:BB:CC:DD:EE:FF',
          hostname: 'workstation',
          openPorts: [],
          firstSeen: '2026-12-01T00:00:00.000Z',
          lastSeen: '2026-12-01T00:00:00.000Z'
        }
      ]
    })
    expect(parsed.devices[0]).toMatchObject({ vendor: '', label: '', notes: '' })
  })
})

describe('new request and result shapes', () => {
  it('accepts IPv6 addresses and vendor names in scan results', () => {
    expect(
      scanResultSchema.parse({
        ip: '2001:db8::1',
        up: true,
        ping: false,
        openPorts: [],
        vendor: 'Acme Devices'
      })
    ).toMatchObject({ ip: '2001:db8::1', vendor: 'Acme Devices' })
  })

  it('accepts schedule patches and device metadata updates', () => {
    expect(
      settingsPatchSchema.parse({
        uiMode: 'advanced',
        scheduleEnabled: true,
        scheduleIntervalMinutes: 15,
        scheduleFrom: '192.168.1.1',
        scheduleTo: '192.168.1.254',
        notifyNewDevices: false
      })
    ).toMatchObject({
      uiMode: 'advanced',
      scheduleEnabled: true,
      scheduleIntervalMinutes: 15
    })
    expect(
      deviceMetadataRequestSchema.parse({
        ip: '2001:db8::1',
        label: 'Printer',
        notes: 'Second floor'
      })
    ).toMatchObject({ label: 'Printer' })
  })

  it('rejects malformed device metadata and unknown schedule fields', () => {
    expect(
      deviceMetadataRequestSchema.safeParse({
        ip: '192.168.1.1',
        label: 'x'.repeat(121),
        notes: ''
      }).success
    ).toBe(false)
    expect(settingsPatchSchema.safeParse({ unknownScheduleField: true }).success).toBe(false)
    expect(settingsPatchSchema.safeParse({ uiMode: 'expert' }).success).toBe(false)
  })
})
