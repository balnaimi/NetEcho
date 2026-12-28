import { existsSync } from 'node:fs'
import path from 'node:path'
import { app } from 'electron'

let dataDirectory: string | null = null

export function setDataDir(directory: string): void {
  dataDirectory = directory
}

export function getDataDir(): string {
  if (!dataDirectory) throw new Error('Data directory has not been initialized')
  return dataDirectory
}

export function getLocalesDir(): string {
  const override = process.env['NETECHO_LOCALES_DIR']
  if (override) return override
  if (app.isPackaged) return path.join(process.resourcesPath, 'locales')
  const fromApp = path.join(app.getAppPath(), 'public', 'locales')
  if (existsSync(fromApp)) return fromApp
  return path.join(process.cwd(), 'public', 'locales')
}

export function getOuiDataPath(): string {
  const override = process.env['NETECHO_OUI_PATH']
  if (override) return override
  if (app.isPackaged) return path.join(process.resourcesPath, 'oui.json')
  const fromApp = path.join(app.getAppPath(), 'node_modules', 'oui-data', 'index.json')
  if (existsSync(fromApp)) return fromApp
  return path.join(process.cwd(), 'node_modules', 'oui-data', 'index.json')
}

export function getAppIconPath(): string {
  if (app.isPackaged) return path.join(process.resourcesPath, 'icon.png')
  return path.join(app.getAppPath(), 'build', 'icon.png')
}
