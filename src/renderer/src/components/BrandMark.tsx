import { useId } from 'react'
import { cn } from '../lib/cn'

export function BrandMark({
  size = 36,
  className
}: {
  size?: number
  className?: string
}): React.ReactNode {
  const id = useId().replaceAll(':', '')
  const backgroundId = `mark-background-${id}`
  const signalId = `mark-signal-${id}`
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn('brand-mark', className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={backgroundId}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#12304B" />
          <stop offset="1" stopColor="#07111F" />
        </linearGradient>
        <linearGradient
          id={signalId}
          x1="18"
          y1="14"
          x2="46"
          y2="52"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#86F7E7" />
          <stop offset="1" stopColor="#5BA8FF" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${backgroundId})`} />
      <g fill="none" stroke={`url(#${signalId})`} strokeLinecap="round">
        <path d="M27.03 23.08A12 12 0 0 1 27.03 40.92" strokeWidth="3.4" />
        <path d="M32.38 17.14A20 20 0 0 1 32.38 46.86" strokeWidth="3.2" />
        <path d="M37.74 11.19A28 28 0 0 1 37.74 52.81" strokeWidth="3" />
      </g>
      <circle cx="19" cy="32" r="4.4" fill={`url(#${signalId})`} />
    </svg>
  )
}
