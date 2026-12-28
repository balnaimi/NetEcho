import * as Dialog from '@radix-ui/react-dialog'
import { Clock3, Globe2, Network, Power, X } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DeviceMetadataRequest, PortInfo } from '../../../shared/types'
import { cn } from '../lib/cn'
import { formatDateTime } from '../lib/format'
import { Button } from './Button'
import { PortChips } from './PortChips'
import { StatusPill } from './StatusPill'

export interface DeviceSnapshot {
  ip: string
  hostname?: string
  mac?: string
  vendor?: string
  label?: string
  notes?: string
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
  onSaveMetadata?: (request: DeviceMetadataRequest) => Promise<void>
  onWake?: () => void
  waking?: boolean
}

function DeviceMetadataEditor({
  device,
  onSaveMetadata,
  onWake,
  waking
}: {
  device: DeviceSnapshot
  onSaveMetadata?: (request: DeviceMetadataRequest) => Promise<void>
  onWake?: () => void
  waking: boolean
}): React.ReactNode {
  const { t } = useTranslation()
  const labelId = useId()
  const notesId = useId()
  const [label, setLabel] = useState(device.label ?? '')
  const [notes, setNotes] = useState(device.notes ?? '')
  const [saving, setSaving] = useState(false)
  const dirty = label.trim() !== (device.label ?? '') || notes.trim() !== (device.notes ?? '')

  const saveMetadata = async (): Promise<void> => {
    if (!onSaveMetadata || saving || !dirty) return
    setSaving(true)
    try {
      await onSaveMetadata({ ip: device.ip, label: label.trim(), notes: notes.trim() })
    } catch {
      // The parent shows the failure through a toast.
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {onSaveMetadata && (
        <>
          <div className="field">
            <label htmlFor={labelId} className="field__label">
              {t('deviceDetails.label')}
            </label>
            <input
              id={labelId}
              className="input"
              value={label}
              maxLength={120}
              placeholder={t('deviceDetails.labelPlaceholder')}
              onChange={(event) => setLabel(event.target.value)}
              disabled={saving}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="field">
            <label htmlFor={notesId} className="field__label">
              {t('deviceDetails.notes')}
            </label>
            <textarea
              id={notesId}
              className="input input--textarea"
              value={notes}
              maxLength={1000}
              rows={3}
              placeholder={t('deviceDetails.notesPlaceholder')}
              onChange={(event) => setNotes(event.target.value)}
              disabled={saving}
            />
          </div>
        </>
      )}
      <div className="device-editor__actions">
        {onWake && (
          <Button
            variant="secondary"
            onClick={onWake}
            disabled={!device.mac || waking}
            loading={waking}
          >
            {!waking && <Power size={15} aria-hidden="true" />}
            {waking ? t('deviceDetails.waking') : t('deviceDetails.wake')}
          </Button>
        )}
        {onSaveMetadata && (
          <Button
            variant="primary"
            onClick={() => void saveMetadata()}
            disabled={!dirty}
            loading={saving}
          >
            {t('deviceDetails.saveMetadata')}
          </Button>
        )}
      </div>
      {onWake && !device.mac && <p className="field__hint">{t('deviceDetails.wakeHint')}</p>}
    </>
  )
}

export function DeviceDetailsDialog({
  device,
  open,
  onOpenChange,
  onSaveMetadata,
  onWake,
  waking = false
}: DeviceDetailsDialogProps): React.ReactNode {
  const { t, i18n } = useTranslation()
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
                <Dialog.Title
                  className={cn('dialog__title', !device.label && 'dialog__title--mono')}
                >
                  {device.label || device.ip}
                </Dialog.Title>
                <Dialog.Description className="dialog__description">
                  {[device.hostname, device.vendor].filter(Boolean).join(' · ') ||
                    t('deviceDetails.noHostname')}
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
              <span className="detail-grid__label">{t('deviceDetails.vendor')}</span>
              <span className="detail-grid__value">
                {device.vendor || t('deviceDetails.unknownVendor')}
              </span>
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

          {(onSaveMetadata || onWake) && (
            <div className="detail-section device-editor">
              <div className="detail-section__head">
                <span className="detail-section__title">{t('deviceDetails.identitySection')}</span>
              </div>
              <DeviceMetadataEditor
                key={`${device.ip}:${device.label ?? ''}:${device.notes ?? ''}`}
                device={device}
                onSaveMetadata={onSaveMetadata}
                onWake={onWake}
                waking={waking}
              />
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
