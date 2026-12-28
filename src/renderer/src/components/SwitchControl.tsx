import * as SwitchPrimitive from '@radix-ui/react-switch'
import { useId } from 'react'
import { cn } from '../lib/cn'

interface SwitchControlProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  className?: string
}

export function SwitchControl({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  className
}: SwitchControlProps): React.ReactNode {
  const id = useId()
  const descriptionId = description ? `${id}-description` : undefined
  return (
    <div className={cn('switch-row', disabled && 'switch-row--disabled', className)}>
      <div className="switch-row__copy">
        <label htmlFor={id} className="switch-row__label">
          {label}
        </label>
        {description && (
          <span id={descriptionId} className="switch-row__description">
            {description}
          </span>
        )}
      </div>
      <SwitchPrimitive.Root
        id={id}
        className="switch"
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={descriptionId}
      >
        <SwitchPrimitive.Thumb className="switch__thumb" />
      </SwitchPrimitive.Root>
    </div>
  )
}
