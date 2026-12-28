import { useTranslation } from 'react-i18next'
import type { PortInfo } from '../../../shared/types'
import { cn } from '../lib/cn'

export function PortChips({
  ports,
  limit = 3,
  className
}: {
  ports: readonly PortInfo[]
  limit?: number
  className?: string
}): React.ReactNode {
  const { t } = useTranslation()
  if (ports.length === 0) {
    return <span className="muted-dash">—</span>
  }
  const visible = ports.slice(0, limit)
  const hidden = ports.slice(limit)
  return (
    <span className={cn('port-chips', className)}>
      {visible.map((entry) => (
        <span
          key={entry.port}
          className="port-chip"
          title={t(`services.${entry.port}`, { defaultValue: entry.service })}
        >
          <span className="port-chip__number">{entry.port}</span>
          <span className="port-chip__service">
            {t(`services.${entry.port}`, { defaultValue: entry.service })}
          </span>
        </span>
      ))}
      {hidden.length > 0 && (
        <span
          className="port-chip port-chip--more"
          title={hidden
            .map(
              (entry) =>
                `${entry.port} ${t(`services.${entry.port}`, { defaultValue: entry.service })}`
            )
            .join(', ')}
        >
          +{hidden.length}
        </span>
      )}
    </span>
  )
}
