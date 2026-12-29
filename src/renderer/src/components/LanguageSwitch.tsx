import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../../../shared/types'
import { useApp } from '../context/AppContext'
import { cn } from '../lib/cn'

const LANGUAGES: Language[] = ['en', 'ar']

export function LanguageSwitch(): React.ReactNode {
  const { t } = useTranslation()
  const { state, changeLanguage } = useApp()
  const [changingLanguage, setChangingLanguage] = useState<Language | null>(null)

  const onLanguage = async (language: Language): Promise<void> => {
    if (language === state.settings.language || changingLanguage) return
    setChangingLanguage(language)
    await changeLanguage(language)
    setChangingLanguage(null)
  }

  return (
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
  )
}
