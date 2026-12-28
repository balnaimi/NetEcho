import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function EmptyState({
  icon,
  title,
  description,
  children,
  className
}: {
  icon: ReactNode
  title: string
  description: string
  children?: ReactNode
  className?: string
}): ReactNode {
  return (
    <div className={cn('empty-state', className)}>
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__description">{description}</p>
      {children && <div className="empty-state__actions">{children}</div>}
    </div>
  )
}
