export type Language = 'en' | 'ar'

export type ThemePreference = 'system' | 'light' | 'dark'

export type UiMode = 'simple' | 'advanced'

export type PortMode = 'fast' | 'full'

export type IpFamily = 'ipv4' | 'ipv6'

export interface Settings {
  language: Language
  theme: ThemePreference
  uiMode: UiMode
  portMode: PortMode
  resolveHostnames: boolean
  timeoutMs: number
  concurrency: number
  scheduleEnabled: boolean
  scheduleIntervalMinutes: number
  scheduleFrom: string
  scheduleTo: string
  notifyNewDevices: boolean
}

export type SettingsPatch = Partial<Settings>

export interface AppState {
  settings: Settings
  version: string
  name: string
  repositoryUrl: string
  issuesUrl: string
  websiteUrl: string
  contactEmail: string
  license: string
}

export interface PortInfo {
  port: number
  service: string
}

export interface IpRange {
  from: string
  to: string
  count: number
  family: IpFamily
}

export interface NetworkInterface {
  family: IpFamily
  name: string
  address: string
  netmask: string
  mac: string
  cidr: string
  range: IpRange | null
}

export interface InterfacesInfo {
  interfaces: NetworkInterface[]
  defaultInterface: NetworkInterface | null
}

export interface ScanRequest {
  from: string
  to: string
  portMode: PortMode
  timeoutMs: number
  concurrency: number
  resolveHostnames: boolean
}

export interface ScanResult {
  ip: string
  up: boolean
  ping: boolean
  openPorts: PortInfo[]
  mac?: string
  hostname?: string
  vendor?: string
}

export interface ScanProgress {
  scanId: number
  done: number
  total: number
  results: ScanResult[]
}

export interface ScanSummary {
  scanId: number
  range: IpRange
  results: ScanResult[]
  cancelled: boolean
  startedAt: string
  finishedAt: string
  durationMs: number
  historyId: string | null
}

export type ScanErrorCode =
  | 'INVALID_RANGE'
  | 'FAMILY_MISMATCH'
  | 'RANGE_TOO_LARGE'
  | 'INVALID_REQUEST'
  | 'SCAN_BUSY'
  | 'SCAN_FAILED'

export type ScanStartResult =
  { ok: true; summary: ScanSummary } | { ok: false; code: ScanErrorCode }

export interface Device {
  ip: string
  mac: string
  hostname: string
  openPorts: PortInfo[]
  firstSeen: string
  lastSeen: string
  vendor: string
  label: string
  notes: string
}

export interface HistoryEntry {
  id: string
  at: string
  from: string
  to: string
  scanned: number
  found: number
  results: ScanResult[]
  cancelled: boolean
  durationMs: number
}

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  hasUpdate: boolean
  name: string
  url: string
  sourceUrl: string
  publishedAt: string
}

export type UpdateCheckResult =
  { ok: true; info: UpdateInfo } | { ok: false; code: 'UPDATE_CHECK_FAILED' }

export interface SaveTextRequest {
  defaultName: string
  content: string
}

export type SaveTextResult =
  | { ok: true; saved: boolean; path?: string }
  | { ok: false; code: 'SAVE_FAILED' | 'INVALID_REQUEST' }

export type LocaleBundle = Record<string, unknown>

export interface ScanProgressEvent {
  scanId: number
  done: number
  total: number
  results: ScanResult[]
}

export interface DeviceMetadataRequest {
  ip: string
  label: string
  notes: string
}

export type UpdateDeviceResult =
  { ok: true; devices: Device[] } | { ok: false; code: 'INVALID_REQUEST' | 'NOT_FOUND' }

export type WakeOnLanResult =
  | { ok: true; targets: string[] }
  | { ok: false; code: 'INVALID_REQUEST' | 'NOT_FOUND' | 'NO_MAC' | 'SEND_FAILED' }

export interface ScheduleStatus {
  enabled: boolean
  running: boolean
  nextRunAt: string | null
  lastRunAt: string | null
  lastError: ScanErrorCode | null
  intervalMinutes: number
  from: string
  to: string
  notifyNewDevices: boolean
}

export interface LibraryChangedEvent {
  at: string
  source: 'scheduled'
  found: number
  newDevices: ScanResult[]
}
