import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '../../../shared/types'
import { formatDateTime, formatDuration, formatNumber } from '../lib/format'
import { Button } from './Button'
import { PortChips } from './PortChips'
import { StatusPill } from './StatusPill'

export function HistoryDialog({
  entry,
  open,
  onOpenChange
}: {
  entry: HistoryEntry | null
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  if (!entry) return null
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog dialog--wide">
          <div className="dialog__topline">
            <div>
              <span className="eyebrow">{t('history.dialogEyebrow')}</span>
              <Dialog.Title className="dialog__title">{t('history.dialogTitle')}</Dialog.Title>
              <Dialog.Description className="dialog__description">
                {formatDateTime(entry.at, language)} · {entry.from} → {entry.to}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common.close')}>
                <X size={18} aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="history-dialog__summary">
            <div>
              <StatusPill tone={entry.cancelled ? 'warning' : 'online'}>
                {entry.cancelled ? t('history.cancelled') : t('history.completed')}
              </StatusPill>
            </div>
            <div>
              <span className="summary-label">{t('history.scanned')}</span>
              <span className="summary-value">{formatNumber(entry.scanned, language)}</span>
            </div>
            <div>
              <span className="summary-label">{t('history.found')}</span>
              <span className="summary-value">{formatNumber(entry.found, language)}</span>
            </div>
            <div>
              <span className="summary-label">{t('history.duration')}</span>
              <span className="summary-value">{formatDuration(entry.durationMs, t)}</span>
            </div>
          </div>

          <div className="history-dialog__list">
            {entry.results.length === 0 ? (
              <p className="detail-section__empty">{t('history.noDevices')}</p>
            ) : (
              entry.results.map((result) => (
                <div key={result.ip} className="history-result">
                  <div className="history-result__identity">
                    <span className="mono history-result__ip">{result.ip}</span>
                    <span className="history-result__hostname">
                      {[result.hostname, result.vendor].filter(Boolean).join(' · ') ||
                        t('results.table.unknown')}
                    </span>
                  </div>
                  <div className="history-result__mac mono">
                    {result.mac || t('results.table.unknown')}
                  </div>
                  <PortChips ports={result.openPorts} limit={3} />
                </div>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
