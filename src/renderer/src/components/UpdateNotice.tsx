import { ArrowUpRight, Download, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { UpdateInfo } from '../../../shared/types'
import { Button } from './Button'

interface UpdateNoticeProps {
  update: UpdateInfo
  onDismiss: () => void
  onDownload: () => void
  onSource: () => void
}

export function UpdateNotice({
  update,
  onDismiss,
  onDownload,
  onSource
}: UpdateNoticeProps): React.ReactNode {
  const { t } = useTranslation()
  return (
    <div className="update-notice">
      <div className="update-notice__head">
        <span className="update-notice__eyebrow">
          <span className="update-notice__dot" aria-hidden="true" />
          {t('update.available')}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="btn--tight"
          onClick={onDismiss}
          aria-label={t('update.dismiss')}
          title={t('update.dismiss')}
        >
          <X size={14} aria-hidden="true" />
        </Button>
      </div>
      <div className="update-notice__title">
        {t('update.version', { version: update.latestVersion })}
      </div>
      <div className="update-notice__actions">
        <Button variant="primary" size="sm" onClick={onDownload}>
          <Download size={14} aria-hidden="true" />
          {t('update.download')}
        </Button>
        <Button variant="ghost" size="sm" onClick={onSource}>
          {t('update.source')}
          <ArrowUpRight size={14} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
