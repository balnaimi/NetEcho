import { Search, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from '../lib/cn'

interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  clearLabel: string
  disabled?: boolean
  className?: string
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  clearLabel,
  disabled = false,
  className
}: SearchFieldProps): ReactNode {
  const id = useId()
  return (
    <div className={cn('search-field', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search size={16} className="search-field__icon" aria-hidden="true" />
      <input
        id={id}
        className="search-field__input"
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <button
          type="button"
          className="search-field__clear"
          aria-label={clearLabel}
          onClick={() => onChange('')}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
