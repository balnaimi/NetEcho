import { Clock3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../lib/cn'
import { formatClock, formatNumber } from '../lib/format'
import type { ScanStatus } from '../context/ScanContext'

interface ScanPulseCardProps {
  scanning: boolean
  status: ScanStatus
  elapsedMs: number
  progress: { done: number; total: number }
  className?: string
}

export function ScanPulseCard({
  scanning,
  status,
  elapsedMs,
  progress,
  className
}: ScanPulseCardProps): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0
  const statusLabel = scanning
    ? t('scan.statusScanning')
    : status === 'complete'
      ? t('scan.statusComplete')
      : status === 'cancelled'
        ? t('scan.statusCancelled')
        : status === 'error'
          ? t('scan.statusError')
          : t('scan.statusIdle')

  return (
    <div className={cn('pulse-card', scanning && 'pulse-card--active', className)}>
      <div className="pulse-card__top">
        <span className="pulse-card__label">{t('scan.pulseTitle')}</span>
        <span className="pulse-card__elapsed">
          <Clock3 size={13} aria-hidden="true" />
          {formatClock(elapsedMs)}
        </span>
      </div>
      <div
        className={cn(
          'radar',
          scanning && 'radar--active',
          status === 'complete' && 'radar--complete'
        )}
        aria-hidden="true"
      >
        <span className="radar__ring radar__ring--1" />
        <span className="radar__ring radar__ring--2" />
        <span className="radar__ring radar__ring--3" />
        <span className="radar__ring radar__ring--4" />
        <span className="radar__sweep" />
        <span className="radar__core" />
        <span className="radar__center">
          <span className="radar__percent">{percent}%</span>
          <span className="radar__status">{statusLabel}</span>
        </span>
      </div>
      <div className="pulse-card__progress" aria-live="polite">
        <div className="progress-track">
          <div className="progress-track__fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="pulse-card__progress-copy">
          <span>
            {t('scan.progress', {
              done: formatNumber(progress.done, language),
              total: formatNumber(progress.total, language)
            })}
          </span>
          <span className="pulse-card__hint">{statusLabel}</span>
        </div>
      </div>
    </div>
  )
}
