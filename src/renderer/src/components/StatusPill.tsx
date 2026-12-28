import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export type StatusTone = 'online' | 'offline' | 'neutral' | 'warning' | 'accent'

export function StatusPill({
  tone = 'neutral',
  children,
  className
}: {
  tone?: StatusTone
  children: ReactNode
  className?: string
}): ReactNode {
  return (
    <span className={cn('status-pill', `status-pill--${tone}`, className)}>
      <span className="status-pill__dot" aria-hidden="true" />
      {children}
    </span>
  )
}
