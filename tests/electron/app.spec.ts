import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { _electron as electron, type ElectronApplication, type Page } from 'playwright'

const root = process.cwd()
const english = JSON.parse(
  readFileSync(path.join(root, 'public/locales/en.json'), 'utf8')
) as Record<string, any>
const arabic = JSON.parse(
  readFileSync(path.join(root, 'public/locales/ar.json'), 'utf8')
) as Record<string, any>

function launchApp(dataRoot: string): Promise<ElectronApplication> {
  return electron.launch({
    args: ['.', '--no-sandbox'],
    cwd: root,
    env: {
      ...process.env,
      ELECTRON_DISABLE_SANDBOX: '1',
      XDG_CONFIG_HOME: dataRoot,
      XDG_CACHE_HOME: path.join(dataRoot, 'cache'),
      XDG_DATA_HOME: path.join(dataRoot, 'data')
    }
  })
}

function collectErrors(page: Page, errors: string[]): void {
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
}

function stubLoopbackInterfaces(app: ElectronApplication): Promise<void> {
  return app.evaluate(({ ipcMain }) => {
    const networkInterface = {
      family: 'ipv4',
      name: 'lo',
      address: '127.0.0.1',
      netmask: '255.0.0.0',
      mac: '',
      cidr: '127.0.0.1/32',
      range: { from: '127.0.0.1', to: '127.0.0.1', count: 1, family: 'ipv4' }
    }
    ipcMain.removeHandler('scan:interfaces')
    ipcMain.handle('scan:interfaces', () => ({
      interfaces: [networkInterface],
      defaultInterface: networkInterface
    }))
  })
}

test('opens in Simple mode, switches languages, scans localhost in Advanced and opens the guide', async () => {
  const dataRoot = mkdtempSync(path.join(os.tmpdir(), 'netecho-electron-'))
  const server = net.createServer((socket) => socket.end())
  const serverReady = await new Promise<boolean>((resolve) => {
    server.once('error', () => resolve(false))
    server.listen(8080, '127.0.0.1', () => resolve(true))
  })

  const app = await launchApp(dataRoot)

  const errors: string[] = []
  try {
    const page = await app.firstWindow()
    collectErrors(page, errors)

    await page.waitForSelector('h1')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('h1')).toHaveText(english.quickScan.title)
    await expect(page.locator('.sidebar')).toHaveCount(0)
    await expect(page.getByRole('button', { name: english.quickScan.start })).toBeVisible()
    await expect(page.getByRole('button', { name: english.quickScan.openAdvanced })).toBeVisible()
    await expect(
      page.locator('.mode-switch__button').filter({ hasText: english.mode.simple })
    ).toHaveAttribute('aria-pressed', 'true')

    await page.locator('.language-switch__button').filter({ hasText: 'AR' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('h1')).toHaveText(arabic.quickScan.title)

    await page.locator('.language-switch__button').filter({ hasText: 'EN' }).click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('h1')).toHaveText(english.quickScan.title)

    await page.locator('.mode-switch__button').filter({ hasText: english.mode.advanced }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.scan.title)
    await expect(page.locator('.sidebar')).toBeVisible()

    await page.getByLabel(english.scan.from).fill('127.0.0.1')
    await page.getByLabel(english.scan.to).fill('127.0.0.1')
    await page.getByRole('button', { name: english.scan.start }).click()
    await expect(page.locator('.radar__status')).toHaveText(english.scan.statusComplete, {
      timeout: 40_000
    })
    await expect(page.locator('.stat-card__value').first()).toHaveText('1')
    await expect(page.locator('.data-table tbody')).toContainText('127.0.0.1')

    await page.getByRole('button', { name: english.nav.devices, exact: true }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.devices.title)
    await expect(page.locator('.data-table tbody')).toContainText('127.0.0.1')
    const deviceRow = page.locator('.data-table tbody tr').first()
    await deviceRow.locator('.row-link').click()
    const deviceDialog = page.getByRole('dialog')
    await expect(deviceDialog).toBeVisible()
    await expect(
      deviceDialog.getByRole('heading', { name: '127.0.0.1', exact: true })
    ).toBeVisible()
    await expect(
      deviceDialog.getByRole('button', { name: english.deviceDetails.wake })
    ).toBeDisabled()
    await expect(deviceDialog.getByText(english.deviceDetails.wakeHint)).toBeVisible()
    await deviceDialog.getByLabel(english.deviceDetails.label).fill('Loopback host')
    await deviceDialog.getByLabel(english.deviceDetails.notes).fill('Test machine')
    await deviceDialog.getByRole('button', { name: english.deviceDetails.saveMetadata }).click()
    await expect(
      deviceDialog.getByRole('heading', { name: 'Loopback host', exact: true })
    ).toBeVisible()
    await expect(
      deviceDialog.getByRole('button', { name: english.deviceDetails.saveMetadata })
    ).toBeDisabled()
    await deviceDialog.getByRole('button', { name: english.common.close }).click()
    await expect(deviceRow).toContainText('Loopback host')
    await page.getByLabel(english.devices.search).fill('Test machine')
    await expect(page.locator('.data-table tbody')).toContainText('Loopback host')
    await page.getByLabel(english.devices.search).fill('')

    await page.getByRole('button', { name: english.nav.history, exact: true }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.history.title)
    await expect(page.locator('.history-card')).toHaveCount(1)
    await expect(page.locator('.history-card')).toContainText('127.0.0.1')

    await page.getByRole('button', { name: english.nav.settings, exact: true }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.settings.title)
    await expect(page.locator('.version-row__value')).toHaveText(`v${getVersion()}`)
    const scheduleStatus = page.locator('.schedule-status')
    await expect(scheduleStatus.locator('.status-pill')).toHaveText(
      english.settings.scheduleDisabled
    )
    await page.getByRole('switch', { name: english.settings.scheduleEnable }).click()
    await page.getByLabel(english.settings.scheduleInterval).selectOption('15')
    await page.getByLabel(english.settings.scheduleFrom).fill('127.0.0.1')
    await page.getByLabel(english.settings.scheduleTo).fill('127.0.0.1')
    await page.getByRole('button', { name: english.settings.scheduleSave }).click()
    await expect(scheduleStatus.locator('.status-pill')).toHaveText(english.settings.scheduleActive)
    await expect(scheduleStatus).toContainText(english.settings.scheduleNextRun)
    await page.getByRole('switch', { name: english.settings.scheduleEnable }).click()
    await page.getByRole('button', { name: english.settings.scheduleSave }).click()
    await expect(scheduleStatus.locator('.status-pill')).toHaveText(
      english.settings.scheduleDisabled
    )

    await page.locator('.sidebar .nav-item').filter({ hasText: english.nav.guide }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.guide.title)
    await expect(page.locator('.guide-section')).toHaveCount(english.guide.sections.length)
    await expect(page.locator('.guide-toc__item')).toHaveCount(english.guide.sections.length)
    await expect(page.locator('.guide-section').first()).toContainText(
      english.guide.sections[0].title
    )
    await expect(page.getByRole('button', { name: english.guide.openScanner })).toBeVisible()
    await page.locator('.guide-toc__item').nth(1).click()
    await expect(page.locator('#guide-section-1')).toBeInViewport()

    await page.getByRole('button', { name: english.nav.about, exact: true }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.about.title)
    await expect(page.locator('.about-details')).toContainText('bghub@balnaimi.com')

    expect(errors, 'renderer errors').toEqual([])
  } finally {
    await app.close()
    if (serverReady) await new Promise<void>((resolve) => server.close(() => resolve()))
    rmSync(dataRoot, { recursive: true, force: true })
  }
})

test('runs a quick scan of the current network, shares results with Advanced and remembers the mode', async () => {
  const dataRoot = mkdtempSync(path.join(os.tmpdir(), 'netecho-electron-quick-'))
  const server = net.createServer((socket) => socket.end())
  const serverReady = await new Promise<boolean>((resolve) => {
    server.once('error', () => resolve(false))
    server.listen(8080, '127.0.0.1', () => resolve(true))
  })

  let app = await launchApp(dataRoot)
  const errors: string[] = []
  try {
    let page = await app.firstWindow()
    collectErrors(page, errors)

    await page.waitForSelector('h1')
    await expect(page.locator('h1')).toHaveText(english.quickScan.title)
    await expect(page.locator('.sidebar')).toHaveCount(0)

    await stubLoopbackInterfaces(app)
    await page.reload()
    await page.waitForSelector('h1')
    await expect(page.locator('h1')).toHaveText(english.quickScan.title)

    const quickScan = page.getByRole('button', { name: english.quickScan.start })
    await expect(quickScan).toBeEnabled()
    await quickScan.click()
    await expect(page.locator('.radar__status')).toHaveText(english.scan.statusComplete, {
      timeout: 40_000
    })
    await expect(page.locator('.quick-network')).toContainText('127.0.0.1')
    await expect(page.locator('.quick-device')).toHaveCount(1)
    await expect(page.locator('.quick-device')).toContainText('127.0.0.1')

    await page.getByRole('button', { name: english.quickScan.openAdvanced }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.scan.title)
    await expect(page.locator('.data-table tbody')).toContainText('127.0.0.1')

    await page.locator('.mode-switch__button').filter({ hasText: english.mode.simple }).click()
    await expect(page.locator('h1')).toHaveText(english.quickScan.title)
    await expect(page.locator('.quick-device')).toContainText('127.0.0.1')

    await page.locator('.mode-switch__button').filter({ hasText: english.mode.advanced }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.scan.title)

    await app.close()
    app = await launchApp(dataRoot)
    page = await app.firstWindow()
    collectErrors(page, errors)
    await page.waitForSelector('h1')
    await expect(page.locator('h1')).toHaveText(english.topbar.scan.title)
    await expect(
      page.locator('.mode-switch__button').filter({ hasText: english.mode.advanced })
    ).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: english.nav.devices, exact: true }).click()
    await expect(page.locator('.data-table tbody')).toContainText('127.0.0.1')

    expect(errors, 'renderer errors').toEqual([])
  } finally {
    await app.close().catch(() => undefined)
    if (serverReady) await new Promise<void>((resolve) => server.close(() => resolve()))
    rmSync(dataRoot, { recursive: true, force: true })
  }
})

test('keeps a running scan alive when switching to Advanced', async () => {
  const dataRoot = mkdtempSync(path.join(os.tmpdir(), 'netecho-electron-switch-'))
  const app = await launchApp(dataRoot)
  const errors: string[] = []
  try {
    const page = await app.firstWindow()
    collectErrors(page, errors)
    await page.waitForSelector('h1')

    await stubLoopbackInterfaces(app)
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('scan:start')
      ipcMain.handle('scan:start', async () => {
        await new Promise((resolve) => setTimeout(resolve, 4000))
        return {
          ok: true,
          summary: {
            scanId: 7,
            range: { from: '127.0.0.1', to: '127.0.0.1', count: 1, family: 'ipv4' },
            results: [
              {
                ip: '127.0.0.1',
                up: true,
                ping: false,
                openPorts: [],
                hostname: 'localhost'
              }
            ],
            cancelled: false,
            startedAt: new Date().toISOString(),
            finishedAt: new Date().toISOString(),
            durationMs: 4000,
            historyId: null
          }
        }
      })
    })

    await page.reload()
    await page.waitForSelector('h1')
    const quickScan = page.getByRole('button', { name: english.quickScan.start })
    await expect(quickScan).toBeEnabled()
    await quickScan.click()
    await expect(page.locator('.radar__status')).toHaveText(english.scan.statusScanning)

    await page.locator('.mode-switch__button').filter({ hasText: english.mode.advanced }).click()
    await expect(page.locator('h1')).toHaveText(english.topbar.scan.title)
    await expect(page.locator('.sidebar')).toBeVisible()
    await expect(page.locator('.radar__status')).toHaveText(english.scan.statusComplete, {
      timeout: 40_000
    })
    await expect(page.locator('.data-table tbody')).toContainText('127.0.0.1')

    expect(errors, 'renderer errors').toEqual([])
  } finally {
    await app.close()
    rmSync(dataRoot, { recursive: true, force: true })
  }
})

function getVersion(): string {
  return (JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string })
    .version
}
