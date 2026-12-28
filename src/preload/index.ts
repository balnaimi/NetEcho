import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  AppState,
  Device,
  DeviceMetadataRequest,
  HistoryEntry,
  InterfacesInfo,
  Language,
  LibraryChangedEvent,
  LocaleBundle,
  SaveTextRequest,
  SaveTextResult,
  ScanProgress,
  ScanRequest,
  ScanStartResult,
  ScheduleStatus,
  Settings,
  SettingsPatch,
  UpdateDeviceResult,
  UpdateCheckResult,
  WakeOnLanResult
} from '../shared/types'

const api = {
  getState: (): Promise<AppState> => ipcRenderer.invoke('app:getState'),
  rendererReady: (): void => ipcRenderer.send('app:renderer-ready'),
  updateSettings: (patch: SettingsPatch): Promise<Settings> =>
    ipcRenderer.invoke('settings:update', patch),
  loadLocale: (language: Language): Promise<LocaleBundle> =>
    ipcRenderer.invoke('locale:load', language),
  checkForUpdates: (): Promise<UpdateCheckResult> => ipcRenderer.invoke('updates:check'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:openExternal', url),
  openDataFolder: (): Promise<boolean> => ipcRenderer.invoke('shell:openDataFolder'),

  listInterfaces: (): Promise<InterfacesInfo> => ipcRenderer.invoke('scan:interfaces'),
  startScan: (request: ScanRequest): Promise<ScanStartResult> =>
    ipcRenderer.invoke('scan:start', request),
  cancelScan: (scanId?: number): Promise<boolean> => ipcRenderer.invoke('scan:cancel', scanId),
  onScanProgress: (handler: (progress: ScanProgress) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, progress: ScanProgress): void => handler(progress)
    ipcRenderer.on('scan:progress', listener)
    return () => ipcRenderer.removeListener('scan:progress', listener)
  },
  onLibraryChanged: (handler: (event: LibraryChangedEvent) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, payload: LibraryChangedEvent): void =>
      handler(payload)
    ipcRenderer.on('library:changed', listener)
    return () => ipcRenderer.removeListener('library:changed', listener)
  },
  scheduleStatus: (): Promise<ScheduleStatus> => ipcRenderer.invoke('schedule:status'),

  historyList: (): Promise<HistoryEntry[]> => ipcRenderer.invoke('history:list'),
  historyDelete: (id: string): Promise<HistoryEntry[]> => ipcRenderer.invoke('history:delete', id),
  historyClear: (): Promise<HistoryEntry[]> => ipcRenderer.invoke('history:clear'),

  devicesList: (): Promise<Device[]> => ipcRenderer.invoke('devices:list'),
  devicesClear: (): Promise<Device[]> => ipcRenderer.invoke('devices:clear'),
  updateDeviceMetadata: (request: DeviceMetadataRequest): Promise<UpdateDeviceResult> =>
    ipcRenderer.invoke('devices:updateMetadata', request),
  wakeDevice: (ip: string): Promise<WakeOnLanResult> => ipcRenderer.invoke('devices:wake', ip),

  saveText: (request: SaveTextRequest): Promise<SaveTextResult> =>
    ipcRenderer.invoke('export:save', request),
  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke('clipboard:writeText', text)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
