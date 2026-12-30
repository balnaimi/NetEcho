import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test as base } from '@playwright/test'

const root = process.cwd()
const version = (
  JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string }
).version
const english = JSON.parse(
  readFileSync(path.join(root, 'public/locales/en.json'), 'utf8')
) as Record<string, any>
const arabic = JSON.parse(
  readFileSync(path.join(root, 'public/locales/ar.json'), 'utf8')
) as Record<string, any>

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      await use(errors)
      expect(errors, 'browser errors').toEqual([])
    },
    { auto: true }
  ]
})

test('defaults to English and loads only the English locale', async ({ page }) => {
  const localeRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/locales/') && request.url().endsWith('.json')) {
      localeRequests.push(request.url())
    }
  })

  await page.goto('/')

  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('h1')).toContainText(english.site.hero.titleLine1)
  await expect(page).toHaveTitle(english.site.meta.title)
  await expect(page.locator('.hero__personal')).toContainText(english.site.hero.personal)
  await expect(page.locator('.site-footer__brand p')).toContainText(english.site.footer.blurb)
  await expect(page.locator('.site-language-switch button', { hasText: 'EN' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  expect(localeRequests.some((url) => url.endsWith('/locales/en.json'))).toBe(true)
  expect(localeRequests.some((url) => url.endsWith('/locales/ar.json'))).toBe(false)

  const download = page.locator('.hero__actions a.cta--primary')
  await expect(download).toHaveAttribute(
    'href',
    `https://github.com/balnaimi/NetEcho/releases/download/v${version}/NetEcho-${version}.AppImage`
  )
  await expect(download).toContainText(english.site.hero.primary.replace('{{version}}', version))

  const screenshot = page.locator('.app-frame img')
  await screenshot.scrollIntoViewIfNeeded()
  await expect
    .poll(async () => screenshot.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(400)
  await expect(page.locator('.site-footer__column a[href^="mailto:"]')).toContainText(
    'bghub@balnaimi.com'
  )
  await expect(page.locator('.site-footer__column a[href*="/blob/main/LICENSE"]')).toContainText(
    english.site.actions.license
  )
  await expect(
    page.locator('.download-card__links a').filter({ hasText: english.site.download.sbomLabel })
  ).toHaveAttribute(
    'href',
    `https://github.com/balnaimi/NetEcho/releases/download/v${version}/sbom.cdx.json`
  )
})

test('switches to the external Arabic locale and right-to-left layout', async ({ page }) => {
  const localeRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/locales/ar.json')) localeRequests.push(request.url())
  })

  await page.goto('/')
  await page.locator('.site-language-switch button', { hasText: 'AR' }).click()

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('h1')).toContainText(arabic.site.hero.titleLine1)
  await expect(page.locator('h1')).toContainText(arabic.site.hero.titleLine2)
  await expect(page.locator('.hero__personal')).toContainText(arabic.site.hero.personal)
  await expect(page.locator('.site-footer__brand p')).toContainText(arabic.site.footer.blurb)
  await expect(page).toHaveTitle(arabic.site.meta.title)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    arabic.site.meta.description
  )
  await expect(page.locator('.site-language-switch button', { hasText: 'AR' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  expect(localeRequests).toHaveLength(1)

  await page.locator('.site-language-switch button', { hasText: 'EN' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
})

test('toggles theme, opens the mobile menu, and avoids horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: english.site.theme.toggle }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)

  await page.getByRole('button', { name: english.site.nav.menu }).click()
  await expect(page.locator('.mobile-drawer')).toBeVisible()
  await expect(page.locator('.mobile-drawer__title')).toHaveText(english.site.nav.mobileTitle)
  await page.getByRole('button', { name: english.site.nav.closeMenu }).click()
  await expect(page.locator('.mobile-drawer')).toHaveCount(0)
})

test('keeps the hero radar sweep centered while it spins', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('.scene-sweep')
  const measurements = await page.evaluate(() => {
    const sweep = document.querySelector<HTMLElement>('.scene-sweep')
    const rings = document.querySelector<HTMLElement>('.scene-rings')
    const animation = sweep?.getAnimations()[0]
    if (!sweep || !rings || !animation) return []
    animation.pause()
    const centerOf = (element: HTMLElement): [number, number] => {
      const rect = element.getBoundingClientRect()
      return [rect.left + rect.width / 2, rect.top + rect.height / 2]
    }
    const ringsCenter = centerOf(rings)
    return [0, 3500, 7000, 10500].map((time) => {
      animation.currentTime = time
      const sweepCenter = centerOf(sweep)
      return {
        time,
        offsetX: Math.abs(sweepCenter[0] - ringsCenter[0]),
        offsetY: Math.abs(sweepCenter[1] - ringsCenter[1]),
        transform: getComputedStyle(sweep).transform
      }
    })
  })

  expect(measurements.length).toBeGreaterThan(0)
  for (const sample of measurements) {
    expect(sample.offsetX, `x offset at ${sample.time}ms`).toBeLessThan(1)
    expect(sample.offsetY, `y offset at ${sample.time}ms`).toBeLessThan(1)
  }

  const quarterTurn = measurements.find((sample) => sample.time === 3500)
  const matrix = quarterTurn?.transform.match(/matrix\(([^)]+)\)/)?.[1]
  const values = (matrix ?? '').split(',').map(Number)
  const a = values[0] ?? 0
  const b = values[1] ?? 0
  const c = values[2] ?? 0
  expect(Math.abs(a)).toBeLessThan(0.5)
  expect(Math.abs(b)).toBeGreaterThan(0.5)
  expect(Math.abs(c)).toBeGreaterThan(0.5)
})

test('exposes accessible landmarks, anchors and metadata', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.skip-link')).toHaveAttribute('href', '#main')
  await expect(page.locator('main#main')).toHaveCount(1)
  for (const id of ['features', 'preview', 'how', 'download', 'release', 'faq']) {
    await expect(page.locator(`#${id}`)).toHaveCount(1)
  }
  await expect(page.locator('.site-nav')).toBeVisible()
  await expect(page.locator('.app-frame img')).toHaveAttribute('alt', english.site.preview.imageAlt)
  await expect(page.locator('.feature-card')).toHaveCount(english.site.features.items.length)
  await expect(page.locator('.faq-item')).toHaveCount(english.site.faq.items.length)
})
