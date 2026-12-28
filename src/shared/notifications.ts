import { z } from 'zod'
import type { ScanResult } from './types'

const MAX_NAMED_DEVICES = 3

export const notificationLabelsSchema = z.object({
  newDeviceTitle: z.string().min(1),
  newDevicesTitle: z.string().min(1),
  newDeviceBody: z.string().min(1),
  newDevicesBody: z.string().min(1),
  moreDevices: z.string().min(1)
})

export type NotificationLabels = z.infer<typeof notificationLabelsSchema>

export const FALLBACK_NOTIFICATION_LABELS: NotificationLabels = {
  newDeviceTitle: 'New device found',
  newDevicesTitle: 'New devices found',
  newDeviceBody: '{{device}} joined your network.',
  newDevicesBody: 'New on your network: {{devices}}',
  moreDevices: 'and {{count}} more'
}

function describeDevice(device: ScanResult): string {
  const name = device.hostname || device.vendor
  return name ? `${name} (${device.ip})` : device.ip
}

export function buildNotificationContent(
  devices: readonly ScanResult[],
  labels: NotificationLabels
): { title: string; body: string } {
  const named = devices.slice(0, MAX_NAMED_DEVICES).map(describeDevice)
  const remaining = devices.length - named.length
  if (remaining > 0) {
    named.push(labels.moreDevices.replace('{{count}}', String(remaining)))
  }
  if (devices.length === 1) {
    return {
      title: labels.newDeviceTitle,
      body: labels.newDeviceBody.replace('{{device}}', named[0] ?? '')
    }
  }
  return {
    title: labels.newDevicesTitle,
    body: labels.newDevicesBody.replace('{{devices}}', named.join(', '))
  }
}
