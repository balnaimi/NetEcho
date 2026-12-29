import { BookOpen, Download, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { QuickScanPage } from '../pages/QuickScanPage'
import { BrandMark } from './BrandMark'
import { Button } from './Button'
import { LanguageSwitch } from './LanguageSwitch'
import { ModeSwitch } from './ModeSwitch'
import { ThemeToggle } from './ThemeToggle'

export function SimpleShell({
  onOpenAdvanced,
  onOpenGuide
}: {
  onOpenAdvanced: () => void
  onOpenGuide: () => void
}): React.ReactNode {
  const { t } = useTranslation()
  const { update, openExternal } = useApp()

  return (
    <div className="app-shell app-shell--simple">
      <a className="skip-link" href="#simple-main">
        {t('common.skipToContent')}
      </a>
      <div className="app-main">
        <header className="topbar simple-topbar">
          <div className="simple-brand">
            <BrandMark size={38} />
            <div className="simple-brand__copy">
              <span className="simple-brand__name">{t('app.title')}</span>
              <span className="simple-brand__tagline">{t('app.tagline')}</span>
            </div>
          </div>
          <div className="topbar__actions">
            {update && (
              <button
                type="button"
                className="update-pill"
                onClick={() => void openExternal(update.url || update.sourceUrl)}
                title={t('update.version', { version: update.latestVersion })}
              >
                <Download size={14} aria-hidden="true" />
                {t('update.available')}
              </button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenGuide}
              title={t('nav.guide')}
              aria-label={t('nav.guide')}
            >
              <BookOpen size={18} aria-hidden="true" />
            </Button>
            <span className="privacy-pill">
              <ShieldCheck size={14} aria-hidden="true" />
              {t('topbar.private')}
            </span>
            <ModeSwitch />
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </header>
        <main className="app-content simple-content" id="simple-main">
          <QuickScanPage onOpenAdvanced={onOpenAdvanced} />
        </main>
      </div>
    </div>
  )
}
