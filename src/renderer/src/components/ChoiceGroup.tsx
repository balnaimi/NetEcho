import { useId, type ReactNode } from 'react'
import { cn } from '../lib/cn'

export interface ChoiceOption<T extends string> {
  value: T
  label: string
  description?: string
  icon?: ReactNode
}

interface ChoiceGroupProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: Array<ChoiceOption<T>>
  ariaLabel: string
  variant?: 'pill' | 'card'
  disabled?: boolean
  className?: string
}

export function ChoiceGroup<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  variant = 'pill',
  disabled = false,
  className
}: ChoiceGroupProps<T>): ReactNode {
  const groupName = useId()
  return (
    <div
      className={cn('choice-group', `choice-group--${variant}`, className)}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <label
            key={option.value}
            className={cn('choice', selected && 'choice--selected', disabled && 'choice--disabled')}
          >
            <input
              className="sr-only"
              type="radio"
              name={groupName}
              value={option.value}
              checked={selected}
              disabled={disabled}
              onChange={() => onChange(option.value)}
            />
            <span className="choice__body">
              {option.icon && <span className="choice__icon">{option.icon}</span>}
              <span className="choice__copy">
                <span className="choice__label">{option.label}</span>
                {option.description && (
                  <span className="choice__description">{option.description}</span>
                )}
              </span>
            </span>
          </label>
        )
      })}
    </div>
  )
}
