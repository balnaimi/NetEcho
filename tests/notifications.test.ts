import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildNotificationContent,
  FALLBACK_NOTIFICATION_LABELS,
  notificationLabelsSchema
} from '../src/shared/notifications'
import type { ScanResult } from '../src/shared/types'

const device = (ip: string, extra: Partial<ScanResult> = {}): ScanResult => ({
  ip,
  up: true,
  ping: true,
  openPorts: [],
  ...extra
})

describe('new-device notifications', () => {
  it('uses singular and plural titles and names the device', () => {
    const router = device('192.168.1.1', { hostname: 'router' })
    expect(buildNotificationContent([router], FALLBACK_NOTIFICATION_LABELS)).toEqual({
      title: 'New device found',
      body: 'router (192.168.1.1) joined your network.'
    })

    const printer = device('192.168.1.2', { vendor: 'Acme Devices' })
    const unnamed = device('192.168.1.3')
    expect(
      buildNotificationContent([router, printer, unnamed], FALLBACK_NOTIFICATION_LABELS)
    ).toEqual({
      title: 'New devices found',
      body: 'New on your network: router (192.168.1.1), Acme Devices (192.168.1.2), 192.168.1.3'
    })
  })

  it('truncates long lists and reports how many devices remain', () => {
    const devices = Array.from({ length: 5 }, (_, index) =>
      device(`192.168.1.${index + 10}`, { hostname: `host-${index + 1}` })
    )
    const content = buildNotificationContent(devices, FALLBACK_NOTIFICATION_LABELS)
    expect(content.title).toBe('New devices found')
    expect(content.body).toContain('host-1 (192.168.1.10)')
    expect(content.body).toContain('and 2 more')
    expect(content.body).not.toContain('host-4')
  })

  it('validates the localized notification labels in both languages', () => {
    for (const language of ['en', 'ar']) {
      const bundle = JSON.parse(
        readFileSync(path.join(process.cwd(), 'public', 'locales', `${language}.json`), 'utf8')
      ) as { notifications?: unknown }
      const parsed = notificationLabelsSchema.safeParse(bundle.notifications)
      expect(parsed.success, language).toBe(true)
      if (!parsed.success) continue
      const content = buildNotificationContent(
        [device('2001:db8::1', { hostname: 'nas' })],
        parsed.data
      )
      expect(content.title.length).toBeGreaterThan(0)
      expect(content.body).toContain('2001:db8::1')
      expect(content.body).not.toContain('{{')
    }
  })
})
