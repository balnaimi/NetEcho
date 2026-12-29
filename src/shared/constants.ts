export const APP_META = {
  name: 'NetEcho',
  id: 'com.balnaimi.netecho',
  repository: 'balnaimi/NetEcho',
  repositoryUrl: 'https://github.com/balnaimi/NetEcho',
  issuesUrl: 'https://github.com/balnaimi/NetEcho/issues',
  releasesUrl: 'https://github.com/balnaimi/NetEcho/releases',
  websiteUrl: 'https://balnaimi.github.io/NetEcho/',
  contactEmail: 'bghub@balnaimi.com',
  license: 'GPL-3.0-or-later',
  updateApiUrl: 'https://api.github.com/repos/balnaimi/NetEcho/releases/latest'
} as const

export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const
export const UI_MODES = ['simple', 'advanced'] as const
export const PORT_MODES = ['fast', 'full'] as const

export const SCAN_LIMITS = {
  minTimeoutMs: 200,
  maxTimeoutMs: 5000,
  minConcurrency: 8,
  maxConcurrency: 256,
  maxHosts: 65_536
} as const

export const SCHEDULE_INTERVALS = [15, 30, 60, 180, 360, 720, 1440] as const

export const DEFAULT_SETTINGS = {
  language: 'en',
  theme: 'system',
  uiMode: 'simple',
  portMode: 'fast',
  resolveHostnames: true,
  timeoutMs: 700,
  concurrency: 48,
  scheduleEnabled: false,
  scheduleIntervalMinutes: 60,
  scheduleFrom: '',
  scheduleTo: '',
  notifyNewDevices: true
} as const
