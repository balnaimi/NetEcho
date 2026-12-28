import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default'
}: {
  label: string
  value: ReactNode
  hint?: string
  icon: ReactNode
  tone?: 'default' | 'accent' | 'success' | 'warning'
}): ReactNode {
  return (
    <div className={cn('stat-card', `stat-card--${tone}`)}>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        <span className="stat-card__icon" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="stat-card__value">{value}</div>
      {hint && <div className="stat-card__hint">{hint}</div>}
    </div>
  )
}
