import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, shell } from 'electron'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { APP_META } from '../shared/constants'
import {
  devicesFileSchema,
  externalUrlSchema,
  historyFileSchema,
  historyIdSchema,
  languageSchema,
  saveTextRequestSchema,
  scanRequestSchema,
  settingsPatchSchema
} from '../shared/schemas'
import type {
  AppState,
  Device,
  HistoryEntry,
  Language,
  LocaleBundle,
  SaveTextResult,
  ScanProgress,
  ScanResult,
  ScanStartResult,
  UpdateCheckResult
} from '../shared/types'
import { loadLocaleBundle } from './locale'
import { addHistoryEntry, createHistoryEntry, mergeDevices } from './library'
import { getDataDir } from './paths'
import {
  detectDefaultInterface,
  enrichWithHostnames,
  enrichWithMac,
  listInterfaces,
  normalizeRange,
  scanRange
} from './scanner'
import { isAllowedExternalUrl } from './security'
import { JsonStore, SettingsStore, type StoreCodec } from './store'
import { checkForUpdates } from './updates'

const historyCodec: StoreCodec<{ entries: HistoryEntry[] }> = {
  parse: (value) => historyFileSchema.parse(value) as { entries: HistoryEntry[] }
}

const devicesCodec: StoreCodec<{ devices: Device[] }> = {
  parse: (value) => devicesFileSchema.parse(value) as { devices: Device[] }
}

const textSchema = z.string().max(20_000_000)
const scanIdSchema = z.number().int().positive()
const dialogLabelsSchema = z.object({
  saveTitle: z.string().min(1),
  saveButton: z.string().min(1),
  csvFilter: z.string().min(1),
  jsonFilter: z.string().min(1)
})

let settingsStore: SettingsStore
let historyStore: JsonStore<{ entries: HistoryEntry[] }>
let devicesStore: JsonStore<{ devices: Device[] }>

const activeScans = new Map<number, AbortController>()
let scanSequence = 0

interface DialogLabels {
  title: string
  buttonLabel: string
  csvFilter: string
  jsonFilter: string
}

const FALLBACK_DIALOG_LABELS: DialogLabels = {
  title: 'Save scan results',
  buttonLabel: 'Save',
  csvFilter: 'CSV document',
  jsonFilter: 'JSON document'
}

async function loadDialogLabels(): Promise<DialogLabels> {
  try {
    const bundle = await loadLocaleBundle(settingsStore.read().language)
    const dialogs = bundle['dialogs']
    if (dialogs && typeof dialogs === 'object') {
      const parsed = dialogLabelsSchema.safeParse(dialogs)
      if (parsed.success) {
        return {
          title: parsed.data.saveTitle,
          buttonLabel: parsed.data.saveButton,
          csvFilter: parsed.data.csvFilter,
          jsonFilter: parsed.data.jsonFilter
        }
      }
    }
  } catch {
    // Fall back to English if the locale file cannot be read.
  }
  return FALLBACK_DIALOG_LABELS
}

export function abortActiveScans(): void {
  for (const controller of activeScans.values()) controller.abort()
}

function getAppState(): AppState {
  return {
    settings: settingsStore.read(),
    version: app.getVersion(),
    name: APP_META.name,
    repositoryUrl: APP_META.repositoryUrl,
    issuesUrl: APP_META.issuesUrl,
    websiteUrl: APP_META.websiteUrl,
    contactEmail: APP_META.contactEmail,
    license: APP_META.license
  }
}

function sendProgress(sender: Electron.WebContents, payload: ScanProgress): void {
  if (sender.isDestroyed()) return
  try {
    sender.send('scan:progress', payload)
  } catch {
    // The window may have closed between the check and the send.
  }
}

function openSaveDialog(
  window: BrowserWindow | null,
  defaultName: string,
  labels: DialogLabels
): Promise<Electron.SaveDialogReturnValue> {
  const extension = path.extname(defaultName).toLowerCase()
  const options: Electron.SaveDialogOptions = {
    title: labels.title,
    defaultPath: path.join(app.getPath('documents'), defaultName),
    buttonLabel: labels.buttonLabel,
    filters: [
      {
        name: extension === '.json' ? labels.jsonFilter : labels.csvFilter,
        extensions: [extension === '.json' ? 'json' : 'csv']
      }
    ],
    properties: ['createDirectory', 'showOverwriteConfirmation']
  }
  return window ? dialog.showSaveDialog(window, options) : dialog.showSaveDialog(options)
}

function registerScanHandlers(): void {
  ipcMain.handle('scan:interfaces', () => {
    return { interfaces: listInterfaces(), defaultInterface: detectDefaultInterface() }
  })

  ipcMain.handle('scan:start', async (event, rawRequest: unknown): Promise<ScanStartResult> => {
    const parsedRequest = scanRequestSchema.safeParse(rawRequest)
    if (!parsedRequest.success) return { ok: false, code: 'INVALID_REQUEST' }
    if (activeScans.size > 0) return { ok: false, code: 'SCAN_BUSY' }

    const request = parsedRequest.data
    let range
    try {
      range = normalizeRange(request.from, request.to)
    } catch (error) {
      if (error instanceof Error && error.message === 'RANGE_TOO_LARGE') {
        return { ok: false, code: 'RANGE_TOO_LARGE' }
      }
      return { ok: false, code: 'INVALID_RANGE' }
    }

    const scanId = ++scanSequence
    const controller = new AbortController()
    activeScans.set(scanId, controller)
    const sender = event.sender
    const onDestroyed = (): void => controller.abort()
    sender.once('destroyed', onDestroyed)

    const pending: ScanResult[] = []
    let latestDone = 0
    let latestTotal = range.count
    let flushTimer: NodeJS.Timeout | null = null

    const flush = (): void => {
      if (flushTimer) {
        clearTimeout(flushTimer)
        flushTimer = null
      }
      if (pending.length === 0) return
      const results = pending.splice(0, pending.length)
      sendProgress(sender, { scanId, done: latestDone, total: latestTotal, results })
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
          latestDone = progress.done
          latestTotal = progress.total
          pending.push(progress.result)
          if (pending.length >= 32) {
            flush()
          } else if (!flushTimer) {
            flushTimer = setTimeout(flush, 80)
          }
        },
        controller.signal
      )

      enrichWithMac(results)
      if (request.resolveHostnames && !controller.signal.aborted) {
        await enrichWithHostnames(
          results,
          Math.min(1200, Math.max(400, request.timeoutMs)),
          controller.signal
        )
      }

      const finishedAt = new Date()
      flush()
      const online = results.filter((result) => result.up)
      const finishedIso = finishedAt.toISOString()
      const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime())
      let historyId: string | null = null

      try {
        const deviceData = devicesStore.read() ?? { devices: [] }
        devicesStore.write({
          devices: mergeDevices(deviceData.devices, online, finishedIso)
        })
        const entry = createHistoryEntry({
          at: finishedIso,
          from: range.from,
          to: range.to,
          scanned: results.length,
          results: online,
          cancelled: controller.signal.aborted,
          durationMs
        })
        const history = historyStore.read() ?? { entries: [] }
        historyStore.write({ entries: addHistoryEntry(history.entries, entry) })
        historyId = entry.id
      } catch {
        historyId = null
      }

      return {
        ok: true,
        summary: {
          scanId,
          range,
          results,
          cancelled: controller.signal.aborted,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedIso,
          durationMs,
          historyId
        }
      }
    } catch {
      return { ok: false, code: 'SCAN_FAILED' }
    } finally {
      if (flushTimer) clearTimeout(flushTimer)
      sender.removeListener('destroyed', onDestroyed)
      activeScans.delete(scanId)
    }
  })

  ipcMain.handle('scan:cancel', (_event, rawScanId?: unknown) => {
    if (rawScanId === undefined) {
      for (const controller of activeScans.values()) controller.abort()
      return activeScans.size > 0
    }
    const parsed = scanIdSchema.safeParse(rawScanId)
    if (!parsed.success) return false
    const controller = activeScans.get(parsed.data)
    if (!controller) return false
    controller.abort()
    return true
  })
}

export function initBackend(): void {
  const directory = getDataDir()
  settingsStore = new SettingsStore(path.join(directory, 'settings.json'))
  historyStore = new JsonStore(path.join(directory, 'history.json'), historyCodec)
  devicesStore = new JsonStore(path.join(directory, 'devices.json'), devicesCodec)
  nativeTheme.themeSource = settingsStore.read().theme

  ipcMain.handle('app:getState', (): AppState => getAppState())

  ipcMain.handle('settings:update', (_event, rawPatch: unknown) => {
    const patch = settingsPatchSchema.parse(rawPatch)
    const settings = settingsStore.update(patch)
    nativeTheme.themeSource = settings.theme
    return settings
  })

  ipcMain.handle('locale:load', (_event, rawLanguage: unknown): Promise<LocaleBundle> => {
    const language: Language = languageSchema.parse(rawLanguage)
    return loadLocaleBundle(language)
  })

  ipcMain.handle('updates:check', (): Promise<UpdateCheckResult> => {
    return checkForUpdates(app.getVersion())
  })

  ipcMain.handle('shell:openExternal', async (_event, rawUrl: unknown) => {
    const parsed = externalUrlSchema.safeParse(rawUrl)
    if (!parsed.success || !isAllowedExternalUrl(parsed.data)) return false
    await shell.openExternal(parsed.data)
    return true
  })

  ipcMain.handle('shell:openDataFolder', async () => {
    const failure = await shell.openPath(getDataDir())
    return failure === ''
  })

  ipcMain.handle('export:save', async (event, rawRequest: unknown): Promise<SaveTextResult> => {
    const parsed = saveTextRequestSchema.safeParse(rawRequest)
    if (!parsed.success) return { ok: false, code: 'INVALID_REQUEST' }
    try {
      const window = BrowserWindow.fromWebContents(event.sender)
      const labels = await loadDialogLabels()
      const result = await openSaveDialog(window, parsed.data.defaultName, labels)
      if (result.canceled || !result.filePath) return { ok: true, saved: false }
      await writeFile(result.filePath, parsed.data.content, 'utf8')
      return { ok: true, saved: true, path: result.filePath }
    } catch {
      return { ok: false, code: 'SAVE_FAILED' }
    }
  })

  ipcMain.handle('clipboard:writeText', (_event, rawText: unknown) => {
    const parsed = textSchema.safeParse(rawText)
    if (!parsed.success) return false
    clipboard.writeText(parsed.data)
    return true
  })

  ipcMain.handle('history:list', () => (historyStore.read() ?? { entries: [] }).entries)
  ipcMain.handle('history:delete', (_event, rawId: unknown) => {
    const parsed = historyIdSchema.safeParse(rawId)
    if (!parsed.success) return (historyStore.read() ?? { entries: [] }).entries
    const history = historyStore.read() ?? { entries: [] }
    const entries = history.entries.filter((entry) => entry.id !== parsed.data)
    historyStore.write({ entries })
    return entries
  })
  ipcMain.handle('history:clear', () => {
    historyStore.clear()
    return []
  })

  ipcMain.handle('devices:list', () => (devicesStore.read() ?? { devices: [] }).devices)
  ipcMain.handle('devices:clear', () => {
    devicesStore.clear()
    return []
  })

  registerScanHandlers()
}
