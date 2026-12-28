import { BookOpen, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../../../shared/types'
import { useApp } from '../context/AppContext'
import { cn } from '../lib/cn'
import { pageDefinition, type Page } from '../lib/routes'
import { Button } from './Button'

const LANGUAGES: Language[] = ['en', 'ar']

export function Topbar({
  page,
  onOpenGuide
}: {
  page: Page
  onOpenGuide: () => void
}): React.ReactNode {
  const { t } = useTranslation()
  const { state, cycleTheme, changeLanguage } = useApp()
  const [changingLanguage, setChangingLanguage] = useState<Language | null>(null)
  const definition = pageDefinition(page)
  const theme = state.settings.theme
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  const onLanguage = async (language: Language): Promise<void> => {
    if (language === state.settings.language || changingLanguage) return
    setChangingLanguage(language)
    await changeLanguage(language)
    setChangingLanguage(null)
  }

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
        <div className="language-switch" role="group" aria-label={t('language.switch')}>
          {LANGUAGES.map((language) => (
            <button
              key={language}
              type="button"
              className={cn(
                'language-switch__button',
                state.settings.language === language && 'language-switch__button--active'
              )}
              onClick={() => void onLanguage(language)}
              aria-pressed={state.settings.language === language}
              title={t(`language.${language}`)}
              disabled={changingLanguage !== null}
            >
              {language.toUpperCase()}
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={cycleTheme}
          title={t('theme.cycle', { current: t(`theme.${theme}`) })}
          aria-label={t('theme.cycle', { current: t(`theme.${theme}`) })}
        >
          <ThemeIcon size={18} aria-hidden="true" />
        </Button>
      </div>
    </header>
  )
}
