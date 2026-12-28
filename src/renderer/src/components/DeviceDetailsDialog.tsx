import * as Dialog from '@radix-ui/react-dialog'
import { Clock3, Globe2, Network, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PortInfo } from '../../../shared/types'
import { formatDateTime } from '../lib/format'
import { Button } from './Button'
import { PortChips } from './PortChips'
import { StatusPill } from './StatusPill'

export interface DeviceSnapshot {
  ip: string
  hostname?: string
  mac?: string
  openPorts: PortInfo[]
  ping?: boolean
  up?: boolean
  firstSeen?: string
  lastSeen?: string
}

interface DeviceDetailsDialogProps {
  device: DeviceSnapshot | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeviceDetailsDialog({
  device,
  open,
  onOpenChange
}: DeviceDetailsDialogProps): React.ReactNode {
  const { t } = useTranslation()
  const { i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  if (!device) return null
  const online = device.up ?? true
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog dialog--details">
          <div className="dialog__topline">
            <span className="eyebrow">{t('deviceDetails.title')}</span>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common.close')}>
                <X size={18} aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <div className="device-detail__head">
            <div className="device-detail__identity">
              <div className="device-detail__icon" aria-hidden="true">
                <Network size={22} />
              </div>
              <div>
                <Dialog.Title className="dialog__title dialog__title--mono">
                  {device.ip}
                </Dialog.Title>
                <Dialog.Description className="dialog__description">
                  {device.hostname || t('deviceDetails.noHostname')}
                </Dialog.Description>
              </div>
            </div>
            <StatusPill tone={online ? 'online' : 'offline'}>
              {online ? t('status.online') : t('status.offline')}
            </StatusPill>
          </div>
          <div className="detail-grid">
            <div className="detail-grid__item">
              <span className="detail-grid__label">{t('deviceDetails.address')}</span>
              <span className="detail-grid__value mono">{device.ip}</span>
            </div>
            <div className="detail-grid__item">
              <span className="detail-grid__label">{t('deviceDetails.mac')}</span>
              <span className="detail-grid__value mono">
                {device.mac || t('deviceDetails.noMac')}
              </span>
            </div>
            <div className="detail-grid__item">
              <span className="detail-grid__label">{t('deviceDetails.hostname')}</span>
              <span className="detail-grid__value">
                {device.hostname || t('deviceDetails.noHostname')}
              </span>
            </div>
            {device.ping !== undefined && (
              <div className="detail-grid__item">
                <span className="detail-grid__label">{t('deviceDetails.detected')}</span>
                <span className="method-list">
                  {device.ping && <span className="method-badge">ICMP</span>}
                  {device.openPorts.length > 0 && <span className="method-badge">TCP</span>}
                </span>
              </div>
            )}
            {device.lastSeen && (
              <div className="detail-grid__item detail-grid__item--wide">
                <span className="detail-grid__label">
                  <Clock3 size={13} aria-hidden="true" /> {t('devices.lastSeen')}
                </span>
                <span className="detail-grid__value">
                  {formatDateTime(device.lastSeen, language)}
                </span>
              </div>
            )}
            {device.firstSeen && (
              <div className="detail-grid__item detail-grid__item--wide">
                <span className="detail-grid__label">
                  <Globe2 size={13} aria-hidden="true" /> {t('devices.firstSeen')}
                </span>
                <span className="detail-grid__value">
                  {formatDateTime(device.firstSeen, language)}
                </span>
              </div>
            )}
          </div>
          <div className="detail-section">
            <div className="detail-section__head">
              <span className="detail-section__title">{t('deviceDetails.ports')}</span>
              <span className="detail-section__count">{device.openPorts.length}</span>
            </div>
            {device.openPorts.length > 0 ? (
              <PortChips ports={device.openPorts} limit={device.openPorts.length} />
            ) : (
              <p className="detail-section__empty">{t('deviceDetails.noPorts')}</p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
