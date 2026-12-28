import { app, BrowserWindow, ipcMain, Menu, nativeTheme, session, shell } from 'electron'
import path from 'node:path'
import { APP_META } from '../shared/constants'
import { abortActiveScans, initBackend } from './ipc'
import { setDataDir } from './paths'
import { isAllowedExternalUrl } from './security'

const isSmokeTest = process.argv.includes('--smoke-test')
const WIDTH = 1320
const HEIGHT = 860
const MIN_WIDTH = 1040
const MIN_HEIGHT = 680
const SMOKE_TIMEOUT_MS = 30_000

let mainWindow: BrowserWindow | null = null
let rendererReady = false
let smokeFailed = false

function appIconPath(): string {
  if (app.isPackaged) return path.join(process.resourcesPath, 'icon.png')
  return path.join(app.getAppPath(), 'build', 'icon.png')
}

function createWindow(): BrowserWindow {
  const dark = nativeTheme.shouldUseDarkColors
  const window = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    title: APP_META.name,
    icon: appIconPath(),
    backgroundColor: dark ? '#07111f' : '#f4f7fb',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      enableWebSQL: false,
      safeDialogs: true,
      devTools: !app.isPackaged,
      spellcheck: false,
      navigateOnDragDrop: false
    }
  })

  window.once('ready-to-show', () => window.show())

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  window.webContents.on('will-navigate', (event, url) => {
    if (url === window.webContents.getURL()) return
    event.preventDefault()
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
  })

  window.webContents.on('will-attach-webview', (event) => event.preventDefault())

  if (isSmokeTest) {
    window.webContents.on('console-message', (details) => {
      if (details.level === 'error') {
        smokeFailed = true
        console.error(`[renderer] ${details.message}`)
      }
    })
    window.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
      if (!isMainFrame) return
      smokeFailed = true
      console.error(`SMOKE FAIL: ${description} (${code}) while loading ${url}`)
    })
    window.webContents.on('render-process-gone', (_event, details) => {
      smokeFailed = true
      console.error(`SMOKE FAIL: renderer process gone (${details.reason})`)
      app.exit(1)
    })
  }

  if (process.env['ELECTRON_RENDERER_URL']) {
    void window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void window.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
  })

  return window
}

function registerAppIpc(): void {
  ipcMain.on('app:renderer-ready', (event) => {
    if (!isSmokeTest) return
    if (mainWindow && event.sender !== mainWindow.webContents) return
    rendererReady = true
    if (smokeFailed) {
      console.error('SMOKE FAIL: renderer reported an error during startup')
      app.exit(1)
      return
    }
    console.log('SMOKE OK: renderer initialized')
    setTimeout(() => app.exit(0), 250)
  })
}

function configureSecurity(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })
  session.defaultSession.setPermissionCheckHandler(() => false)
}

async function bootstrap(): Promise<void> {
  app.setName(APP_META.name)
  app.setAppUserModelId(APP_META.id)
  await app.whenReady()

  Menu.setApplicationMenu(null)
  configureSecurity()

  setDataDir(app.getPath('userData'))
  initBackend()
  registerAppIpc()

  mainWindow = createWindow()

  if (isSmokeTest) {
    setTimeout(() => {
      if (rendererReady) return
      console.error('SMOKE FAIL: renderer did not initialize in time')
      app.exit(1)
    }, SMOKE_TIMEOUT_MS)
  }
}

const hasSingleInstanceLock = isSmokeTest ? true : app.requestSingleInstanceLock()
if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.on('before-quit', () => abortActiveScans())

  app
    .whenReady()
    .then(bootstrap)
    .catch((error: unknown) => {
      console.error(
        `NetEcho failed to start: ${error instanceof Error ? error.message : String(error)}`
      )
      app.exit(1)
    })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
