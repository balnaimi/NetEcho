import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ScanScheduler } from '../src/main/scheduler'
import type { ScanRunResult } from '../src/main/scan-service'
import { DEFAULT_SETTINGS } from '../src/shared/constants'
import { normalizeRange } from '../src/shared/ip'
import type { ScanRequest, ScanResult, Settings } from '../src/shared/types'

const device: ScanResult = {
  ip: '192.168.1.1',
  up: true,
  ping: true,
  openPorts: [{ port: 443, service: 'HTTPS' }],
  hostname: 'router'
}

function settings(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

const enabledSettings = settings({
  scheduleEnabled: true,
  scheduleIntervalMinutes: 15,
  scheduleFrom: '192.168.1.1',
  scheduleTo: '192.168.1.3'
})

function okResult(
  request: ScanRequest,
  results: ScanResult[],
  newDevices: ScanResult[] = results.filter((result) => result.up)
): ScanRunResult {
  return {
    ok: true,
    summary: {
      scanId: 1,
      range: normalizeRange(request.from, request.to),
      results,
      cancelled: false,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      durationMs: 100,
      historyId: 'history-1'
    },
    newDevices
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-29T00:00:00.000Z'))
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('scan scheduler', () => {
  it('does not schedule or scan while the feature is disabled', async () => {
    const current = settings()
    const scan = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, [device])
    )
    const scheduler = new ScanScheduler({ readSettings: () => current, scan })
    scheduler.start()

    expect(scheduler.getStatus()).toMatchObject({
      enabled: false,
      running: false,
      nextRunAt: null,
      lastError: null
    })
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000)
    expect(scan).not.toHaveBeenCalled()
    scheduler.stop()
  })

  it('runs a scheduled scan and emits notifications and library events', async () => {
    const current = enabledSettings
    const online: ScanResult[] = [device, { ...device, ip: '192.168.1.2', hostname: 'printer' }]
    const results: ScanResult[] = [
      ...online,
      { ip: '192.168.1.3', up: false, ping: false, openPorts: [] }
    ]
    const scan = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, results, online)
    )
    const notifyNewDevices = vi.fn()
    const onLibraryChanged = vi.fn()
    const scheduler = new ScanScheduler({
      readSettings: () => current,
      scan,
      notifyNewDevices,
      onLibraryChanged
    })
    scheduler.start()

    expect(scheduler.getStatus().nextRunAt).toBe('2026-12-29T00:15:00.000Z')
    await vi.advanceTimersByTimeAsync(15 * 60_000)

    expect(scan).toHaveBeenCalledTimes(1)
    expect(scan.mock.calls[0]?.[0]).toEqual({
      from: '192.168.1.1',
      to: '192.168.1.3',
      portMode: current.portMode,
      timeoutMs: current.timeoutMs,
      concurrency: current.concurrency,
      resolveHostnames: current.resolveHostnames
    })
    expect(notifyNewDevices).toHaveBeenCalledWith(online)
    expect(onLibraryChanged).toHaveBeenCalledWith({
      at: expect.any(String),
      source: 'scheduled',
      found: 2,
      newDevices: online
    })
    expect(scheduler.getStatus()).toMatchObject({
      running: false,
      lastRunAt: '2026-12-29T00:15:00.000Z',
      lastError: null,
      nextRunAt: '2026-12-29T00:30:00.000Z'
    })
    scheduler.stop()
  })

  it('skips notifications when the setting is off or nothing is new', async () => {
    let current = settings({
      scheduleEnabled: true,
      scheduleIntervalMinutes: 15,
      scheduleFrom: '192.168.1.1',
      scheduleTo: '192.168.1.3',
      notifyNewDevices: false
    })
    const scan = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, [device])
    )
    const notifyNewDevices = vi.fn()
    const onLibraryChanged = vi.fn()
    const scheduler = new ScanScheduler({
      readSettings: () => current,
      scan,
      notifyNewDevices,
      onLibraryChanged
    })
    scheduler.start()
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(notifyNewDevices).not.toHaveBeenCalled()
    expect(onLibraryChanged).toHaveBeenCalledTimes(1)
    scheduler.stop()

    current = { ...current, notifyNewDevices: true }
    const scanWithoutNew = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, [device], [])
    )
    const secondScheduler = new ScanScheduler({
      readSettings: () => current,
      scan: scanWithoutNew,
      notifyNewDevices,
      onLibraryChanged
    })
    vi.setSystemTime(new Date('2026-12-29T01:00:00.000Z'))
    secondScheduler.start()
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(notifyNewDevices).not.toHaveBeenCalled()
    secondScheduler.stop()
  })

  it('reports invalid schedules without starting a scan', async () => {
    let current: Settings = { ...enabledSettings, scheduleFrom: '', scheduleTo: '' }
    const scan = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, [device])
    )
    const scheduler = new ScanScheduler({ readSettings: () => current, scan })
    scheduler.start()

    expect(scheduler.getStatus()).toMatchObject({
      enabled: true,
      nextRunAt: null,
      lastError: 'INVALID_RANGE'
    })
    current = { ...enabledSettings, scheduleFrom: '192.168.1.1', scheduleTo: '2001:db8::1' }
    scheduler.refresh()
    expect(scheduler.getStatus()).toMatchObject({
      nextRunAt: null,
      lastError: 'FAMILY_MISMATCH'
    })
    current = { ...enabledSettings, scheduleFrom: '10.0.0.0', scheduleTo: '10.1.0.0' }
    scheduler.refresh()
    expect(scheduler.getStatus()).toMatchObject({
      nextRunAt: null,
      lastError: 'RANGE_TOO_LARGE'
    })
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000)
    expect(scan).not.toHaveBeenCalled()
    scheduler.stop()
  })

  it('records a busy result and retries on the next interval', async () => {
    const current = enabledSettings
    const scan = vi.fn(async (): Promise<ScanRunResult> => ({ ok: false, code: 'SCAN_BUSY' }))
    const onLibraryChanged = vi.fn()
    const scheduler = new ScanScheduler({
      readSettings: () => current,
      scan,
      onLibraryChanged
    })
    scheduler.start()
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(scan).toHaveBeenCalledTimes(1)
    expect(onLibraryChanged).not.toHaveBeenCalled()
    expect(scheduler.getStatus()).toMatchObject({
      lastError: 'SCAN_BUSY',
      lastRunAt: null,
      nextRunAt: '2026-12-29T00:30:00.000Z'
    })
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(scan).toHaveBeenCalledTimes(2)
    scheduler.stop()
  })

  it('turns an unexpected scan exception into SCAN_FAILED', async () => {
    const current = enabledSettings
    const scan = vi.fn(async (): Promise<ScanRunResult> => {
      throw new Error('boom')
    })
    const scheduler = new ScanScheduler({ readSettings: () => current, scan })
    scheduler.start()
    await vi.advanceTimersByTimeAsync(15 * 60_000)
    expect(scheduler.getStatus()).toMatchObject({
      lastError: 'SCAN_FAILED',
      nextRunAt: '2026-12-29T00:30:00.000Z'
    })
    scheduler.stop()
  })

  it('cancels a pending schedule when it is turned off', async () => {
    let current = enabledSettings
    const scan = vi.fn(async (request: ScanRequest): Promise<ScanRunResult> =>
      okResult(request, [device])
    )
    const scheduler = new ScanScheduler({ readSettings: () => current, scan })
    scheduler.start()
    expect(scheduler.getStatus().nextRunAt).not.toBeNull()
    current = { ...current, scheduleEnabled: false }
    scheduler.refresh()
    expect(scheduler.getStatus()).toMatchObject({
      enabled: false,
      nextRunAt: null,
      lastError: null
    })
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(scan).not.toHaveBeenCalled()
    scheduler.stop()
  })
})
