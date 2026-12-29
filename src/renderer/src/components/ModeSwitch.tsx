import { SlidersHorizontal, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { UiMode } from '../../../shared/types'
import { useApp } from '../context/AppContext'
import { cn } from '../lib/cn'

const MODES: Array<{ value: UiMode; icon: typeof Sparkles }> = [
  { value: 'simple', icon: Sparkles },
  { value: 'advanced', icon: SlidersHorizontal }
]

export function ModeSwitch(): React.ReactNode {
  const { t } = useTranslation()
  const { state, updateSettings } = useApp()

  return (
    <div className="mode-switch" role="group" aria-label={t('mode.label')}>
      {MODES.map(({ value, icon: Icon }) => {
        const active = state.settings.uiMode === value
        return (
          <button
            key={value}
            type="button"
            className={cn('mode-switch__button', active && 'mode-switch__button--active')}
            onClick={() => {
              if (!active) void updateSettings({ uiMode: value })
            }}
            aria-pressed={active}
            title={t(`mode.${value}`)}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{t(`mode.${value}`)}</span>
          </button>
        )
      })}
    </div>
  )
}
