import { Notification } from 'electron'
import type { Language, ScanResult } from '../shared/types'
import {
  buildNotificationContent,
  FALLBACK_NOTIFICATION_LABELS,
  notificationLabelsSchema,
  type NotificationLabels
} from '../shared/notifications'
import { loadLocaleBundle } from './locale'
import { getAppIconPath } from './paths'

export async function loadNotificationLabels(language: Language): Promise<NotificationLabels> {
  for (const candidate of [language, 'en'] as const) {
    try {
      const bundle = await loadLocaleBundle(candidate)
      const parsed = notificationLabelsSchema.safeParse(bundle['notifications'])
      if (parsed.success) return parsed.data
    } catch {
      // Try the next locale, then use the static fallback.
    }
  }
  return FALLBACK_NOTIFICATION_LABELS
}

export async function showNewDevicesNotification(
  devices: readonly ScanResult[],
  language: Language
): Promise<void> {
  if (devices.length === 0 || !Notification.isSupported()) return
  const labels = await loadNotificationLabels(language)
  const content = buildNotificationContent(devices, labels)
  const notification = new Notification({ ...content, icon: getAppIconPath() })
  notification.show()
}
