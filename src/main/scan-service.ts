import type {
  ScanErrorCode,
  ScanProgress,
  ScanRequest,
  ScanResult,
  ScanSummary
} from '../shared/types'
import { rangeErrorCode } from '../shared/ip'
import { enrichWithVendor, loadOuiDatabase } from './oui'
import { getOuiDataPath } from './paths'
import { recordScanOutcome, type ScanLibraryStores } from './scan-outcome'
import {
  enrichWithHostnames,
  enrichWithIpv6Neighbors,
  enrichWithMac,
  normalizeRange,
  scanRange
} from './scanner'

export interface ScanServiceDeps extends ScanLibraryStores {
  ouiFile?: string
}

export interface ScanCallbacks {
  onProgress?: (progress: ScanProgress) => void
  onStarted?: (scanId: number) => void
}

export type ScanRunResult =
  { ok: true; summary: ScanSummary; newDevices: ScanResult[] } | { ok: false; code: ScanErrorCode }

interface ActiveScan {
  scanId: number
  controller: AbortController
}

export class ScanService {
  private active: ActiveScan | null = null
  private sequence = 0

  constructor(private readonly deps: ScanServiceDeps) {}

  isBusy(): boolean {
    return this.active !== null
  }

  cancel(scanId?: number): boolean {
    const target = this.active
    if (!target) return false
    if (scanId !== undefined && target.scanId !== scanId) return false
    target.controller.abort()
    return true
  }

  abortActive(): void {
    this.active?.controller.abort()
  }

  async run(request: ScanRequest, callbacks: ScanCallbacks = {}): Promise<ScanRunResult> {
    if (this.active) return { ok: false, code: 'SCAN_BUSY' }

    let range
    try {
      range = normalizeRange(request.from, request.to)
    } catch (error) {
      return { ok: false, code: rangeErrorCode(error) }
    }

    const scanId = ++this.sequence
    const controller = new AbortController()
    this.active = { scanId, controller }
    callbacks.onStarted?.(scanId)

    const pending: ScanResult[] = []
    let latestDone = 0
    let latestTotal = range.count
    let flushTimer: NodeJS.Timeout | null = null

    const flush = (): void => {
      if (flushTimer) {
        clearTimeout(flushTimer)
        flushTimer = null
      }
      if (pending.length === 0 || !callbacks.onProgress) return
      const results = pending.splice(0, pending.length)
      callbacks.onProgress({ scanId, done: latestDone, total: latestTotal, results })
    }

    const startedAt = new Date()
    try {
      const results = await scanRange(
        range,
        {
          portMode: request.portMode,
          timeoutMs: request.timeoutMs,
          concurrency: request.concurrency
        },
        (progress) => {
          if (!callbacks.onProgress) return
          latestDone = progress.done
          latestTotal = progress.total
          pending.push(progress.result)
          if (pending.length >= 32) flush()
          else if (!flushTimer) flushTimer = setTimeout(flush, 80)
        },
        controller.signal
      )

      enrichWithMac(results)
      await enrichWithIpv6Neighbors(results)
      enrichWithVendor(results, loadOuiDatabase(this.deps.ouiFile ?? getOuiDataPath()))
      if (request.resolveHostnames && !controller.signal.aborted) {
        await enrichWithHostnames(
          results,
          Math.min(1200, Math.max(400, request.timeoutMs)),
          controller.signal
        )
      }

      const finishedAt = new Date()
      flush()
      const outcome = recordScanOutcome(this.deps, {
        results,
        range,
        startedAt,
        finishedAt,
        cancelled: controller.signal.aborted
      })

      return {
        ok: true,
        summary: {
          scanId,
          range,
          results,
          cancelled: controller.signal.aborted,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedAt.toISOString(),
          durationMs: outcome.durationMs,
          historyId: outcome.historyId
        },
        newDevices: outcome.newDevices
      }
    } catch {
      return { ok: false, code: 'SCAN_FAILED' }
    } finally {
      if (flushTimer) clearTimeout(flushTimer)
      if (this.active?.scanId === scanId) this.active = null
    }
  }
}
