import { BookOpen, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { pageDefinition, type Page } from '../lib/routes'
import { Button } from './Button'
import { LanguageSwitch } from './LanguageSwitch'
import { ModeSwitch } from './ModeSwitch'
import { ThemeToggle } from './ThemeToggle'

export function Topbar({
  page,
  onOpenGuide
}: {
  page: Page
  onOpenGuide: () => void
}): React.ReactNode {
  const { t } = useTranslation()
  const definition = pageDefinition(page)

  return (
    <header className="topbar">
      <div className="topbar__titles">
        <h1 className="topbar__title">{t(definition.titleKey)}</h1>
        <p className="topbar__subtitle">{t(definition.subtitleKey)}</p>
      </div>
      <div className="topbar__actions">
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
  )
}
