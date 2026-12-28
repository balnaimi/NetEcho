import type {
  LibraryChangedEvent,
  ScanErrorCode,
  ScanRequest,
  ScanResult,
  ScheduleStatus,
  Settings
} from '../shared/types'
import { rangeErrorCode } from '../shared/ip'
import { normalizeRange } from './scanner'
import type { ScanRunResult } from './scan-service'

export interface ScanSchedulerDeps {
  readSettings: () => Settings
  scan: (request: ScanRequest) => Promise<ScanRunResult>
  onLibraryChanged?: (event: LibraryChangedEvent) => void
  notifyNewDevices?: (devices: ScanResult[]) => void
  now?: () => number
}

export class ScanScheduler {
  private timer: NodeJS.Timeout | null = null
  private running = false
  private stopped = true
  private nextRunAt: number | null = null
  private lastRunAt: string | null = null
  private lastError: ScanErrorCode | null = null

  constructor(private readonly deps: ScanSchedulerDeps) {}

  start(): void {
    this.stopped = false
    this.refresh()
  }

  stop(): void {
    this.stopped = true
    this.clearTimer()
    this.nextRunAt = null
  }

  refresh(): void {
    this.lastError = null
    if (this.running) {
      this.nextRunAt = null
      return
    }
    this.arm()
  }

  getStatus(): ScheduleStatus {
    const settings = this.deps.readSettings()
    return {
      enabled: settings.scheduleEnabled,
      running: this.running,
      nextRunAt: this.nextRunAt === null ? null : new Date(this.nextRunAt).toISOString(),
      lastRunAt: this.lastRunAt,
      lastError: this.lastError,
      intervalMinutes: settings.scheduleIntervalMinutes,
      from: settings.scheduleFrom,
      to: settings.scheduleTo,
      notifyNewDevices: settings.notifyNewDevices
    }
  }

  private get clock(): number {
    return this.deps.now ? this.deps.now() : Date.now()
  }

  private clearTimer(): void {
    if (!this.timer) return
    clearTimeout(this.timer)
    this.timer = null
  }

  private arm(): void {
    this.clearTimer()
    this.nextRunAt = null
    if (this.stopped) return

    const settings = this.deps.readSettings()
    if (!settings.scheduleEnabled) return

    try {
      normalizeRange(settings.scheduleFrom, settings.scheduleTo)
    } catch (error) {
      this.lastError = rangeErrorCode(error)
      return
    }

    const intervalMs = settings.scheduleIntervalMinutes * 60_000
    this.nextRunAt = this.clock + intervalMs
    this.timer = setTimeout(() => {
      this.timer = null
      void this.runScheduled()
    }, intervalMs)
  }

  private async runScheduled(): Promise<void> {
    if (this.stopped || this.running) return
    const settings = this.deps.readSettings()
    if (!settings.scheduleEnabled) return

    this.running = true
    this.nextRunAt = null
    this.lastError = null

    try {
      const result = await this.deps.scan({
        from: settings.scheduleFrom,
        to: settings.scheduleTo,
        portMode: settings.portMode,
        timeoutMs: settings.timeoutMs,
        concurrency: settings.concurrency,
        resolveHostnames: settings.resolveHostnames
      })

      if (!result.ok) {
        this.lastError = result.code
        return
      }

      this.lastRunAt = new Date(this.clock).toISOString()
      const latest = this.deps.readSettings()
      if (result.newDevices.length > 0 && latest.scheduleEnabled && latest.notifyNewDevices) {
        this.deps.notifyNewDevices?.(result.newDevices)
      }
      this.deps.onLibraryChanged?.({
        at: result.summary.finishedAt,
        source: 'scheduled',
        found: result.summary.results.filter((entry) => entry.up).length,
        newDevices: result.newDevices
      })
    } catch {
      this.lastError = 'SCAN_FAILED'
    } finally {
      this.running = false
      this.arm()
    }
  }
}
