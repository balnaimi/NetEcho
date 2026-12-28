import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, shell } from 'electron'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { APP_META } from '../shared/constants'
import {
  addressSchema,
  deviceMetadataRequestSchema,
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
  LibraryChangedEvent,
  LocaleBundle,
  SaveTextResult,
  ScanProgress,
  ScanStartResult,
  ScheduleStatus,
  UpdateCheckResult,
  UpdateDeviceResult,
  WakeOnLanResult
} from '../shared/types'
import { loadLocaleBundle } from './locale'
import { showNewDevicesNotification } from './notifications'
import { getDataDir, getOuiDataPath } from './paths'
import { ScanService } from './scan-service'
import { ScanScheduler } from './scheduler'
import { detectDefaultInterface, listInterfaces } from './scanner'
import { isAllowedExternalUrl } from './security'
import { JsonStore, SettingsStore, type StoreCodec } from './store'
import { checkForUpdates } from './updates'
import { wakeOnLan } from './wol'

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

const SCHEDULE_TIMING_KEYS = [
  'scheduleEnabled',
  'scheduleIntervalMinutes',
  'scheduleFrom',
  'scheduleTo'
] as const

let settingsStore: SettingsStore
let historyStore: JsonStore<{ entries: HistoryEntry[] }>
let devicesStore: JsonStore<{ devices: Device[] }>
let shutdownHandler: (() => void) | null = null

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

export function shutdownBackend(): void {
  shutdownHandler?.()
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

function broadcastLibraryChanged(event: LibraryChangedEvent): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed() || window.webContents.isDestroyed()) continue
    try {
      window.webContents.send('library:changed', event)
    } catch {
      // The window may have closed between the check and the send.
    }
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

function registerScanHandlers(service: ScanService): void {
  ipcMain.handle('scan:interfaces', () => {
    return { interfaces: listInterfaces(), defaultInterface: detectDefaultInterface() }
  })

  ipcMain.handle('scan:start', async (event, rawRequest: unknown): Promise<ScanStartResult> => {
    const parsedRequest = scanRequestSchema.safeParse(rawRequest)
    if (!parsedRequest.success) return { ok: false, code: 'INVALID_REQUEST' }

    const sender = event.sender
    let scanId: number | null = null
    const onDestroyed = (): void => {
      if (scanId !== null) service.cancel(scanId)
    }
    sender.once('destroyed', onDestroyed)

    try {
      const result = await service.run(parsedRequest.data, {
        onStarted: (id) => {
          scanId = id
        },
        onProgress: (progress) => sendProgress(sender, progress)
      })
      if (!result.ok) return { ok: false, code: result.code }
      return { ok: true, summary: result.summary }
    } finally {
      sender.removeListener('destroyed', onDestroyed)
    }
  })

  ipcMain.handle('scan:cancel', (_event, rawScanId?: unknown) => {
    if (rawScanId === undefined) return service.cancel()
    const parsed = scanIdSchema.safeParse(rawScanId)
    if (!parsed.success) return false
    return service.cancel(parsed.data)
  })
}

function registerSettingsHandlers(scheduler: ScanScheduler): void {
  ipcMain.handle('settings:update', (_event, rawPatch: unknown) => {
    const patch = settingsPatchSchema.parse(rawPatch)
    const settings = settingsStore.update(patch)
    nativeTheme.themeSource = settings.theme
    if (SCHEDULE_TIMING_KEYS.some((key) => Object.prototype.hasOwnProperty.call(patch, key))) {
      scheduler.refresh()
    }
    return settings
  })

  ipcMain.handle('schedule:status', (): ScheduleStatus => scheduler.getStatus())
}

function registerDeviceHandlers(): void {
  ipcMain.handle('devices:list', () => (devicesStore.read() ?? { devices: [] }).devices)
  ipcMain.handle('devices:clear', () => {
    devicesStore.clear()
    return []
  })

  ipcMain.handle('devices:updateMetadata', (_event, rawRequest: unknown): UpdateDeviceResult => {
    const parsed = deviceMetadataRequestSchema.safeParse(rawRequest)
    if (!parsed.success) return { ok: false, code: 'INVALID_REQUEST' }
    const data = devicesStore.read() ?? { devices: [] }
    let found = false
    const devices = data.devices.map((device) => {
      if (device.ip !== parsed.data.ip) return device
      found = true
      return {
        ...device,
        label: parsed.data.label.trim(),
        notes: parsed.data.notes.trim()
      }
    })
    if (!found) return { ok: false, code: 'NOT_FOUND' }
    devicesStore.write({ devices })
    return { ok: true, devices }
  })

  ipcMain.handle('devices:wake', async (_event, rawIp: unknown): Promise<WakeOnLanResult> => {
    const parsed = addressSchema.safeParse(rawIp)
    if (!parsed.success) return { ok: false, code: 'INVALID_REQUEST' }
    const data = devicesStore.read() ?? { devices: [] }
    const device = data.devices.find((entry) => entry.ip === parsed.data)
    if (!device) return { ok: false, code: 'NOT_FOUND' }
    if (!device.mac) return { ok: false, code: 'NO_MAC' }
    try {
      return await wakeOnLan(device.mac)
    } catch {
      return { ok: false, code: 'SEND_FAILED' }
    }
  })
}

export function initBackend(): void {
  const directory = getDataDir()
  settingsStore = new SettingsStore(path.join(directory, 'settings.json'))
  historyStore = new JsonStore(path.join(directory, 'history.json'), historyCodec)
  devicesStore = new JsonStore(path.join(directory, 'devices.json'), devicesCodec)
  nativeTheme.themeSource = settingsStore.read().theme

  ipcMain.handle('app:getState', (): AppState => getAppState())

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

  registerDeviceHandlers()

  const scanService = new ScanService({
    devices: devicesStore,
    history: historyStore,
    ouiFile: getOuiDataPath()
  })
  const scheduler = new ScanScheduler({
    readSettings: () => settingsStore.read(),
    scan: (request) => scanService.run(request),
    onLibraryChanged: broadcastLibraryChanged,
    notifyNewDevices: (devices) => {
      const language = settingsStore.read().language
      void showNewDevicesNotification(devices, language).catch(() => {})
    }
  })

  registerScanHandlers(scanService)
  registerSettingsHandlers(scheduler)

  shutdownHandler = () => {
    scheduler.stop()
    scanService.abortActive()
  }
  scheduler.start()
}
