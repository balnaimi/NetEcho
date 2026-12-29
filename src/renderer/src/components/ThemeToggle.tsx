import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import { Button } from './Button'

export function ThemeToggle(): React.ReactNode {
  const { t } = useTranslation()
  const { state, cycleTheme } = useApp()
  const theme = state.settings.theme
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={cycleTheme}
      title={t('theme.cycle', { current: t(`theme.${theme}`) })}
      aria-label={t('theme.cycle', { current: t(`theme.${theme}`) })}
    >
      <ThemeIcon size={18} aria-hidden="true" />
    </Button>
  )
}
