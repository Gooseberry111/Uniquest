import { useId } from 'react'
import { cn } from '@/lib/utils'

/** Shared geometry: a two-part ribbon "U" whose taller right stroke rises like a path forward. */
const LOGO_LEFT_PATH = 'M7 12.2 14 9v13c0 3.31 2.69 6 6 6v7c-7.18 0-13-5.82-13-13z'
const LOGO_RIGHT_PATH = 'M26 8.2 33 5v17c0 7.18-5.82 13-13 13v-7c3.31 0 6-2.69 6-6z'

export interface LogoMarkProps {
  /** Pixel size of the square mark. */
  size?: number
  /** `default` for light backgrounds, `inverse` for purple backgrounds. */
  tone?: 'default' | 'inverse'
  className?: string
}

export function LogoMark({ size = 36, tone = 'default', className }: LogoMarkProps) {
  const id = useId()
  const inverse = tone === 'inverse'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={`${id}-l`} x1="7" y1="9" x2="20" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor={inverse ? '#FFFFFF' : '#9B7BFF'} />
          <stop offset="1" stopColor={inverse ? '#D9CEFF' : '#6A3EF0'} />
        </linearGradient>
        <linearGradient
          id={`${id}-r`}
          x1="33"
          y1="5"
          x2="20"
          y2="35"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={inverse ? '#FFFFFF' : '#5426D9'} />
          <stop offset="1" stopColor={inverse ? '#EAE3FF' : '#32118C'} />
        </linearGradient>
      </defs>
      <path d={LOGO_LEFT_PATH} fill={`url(#${id}-l)`} />
      <path d={LOGO_RIGHT_PATH} fill={`url(#${id}-r)`} />
    </svg>
  )
}

export interface LogoProps extends LogoMarkProps {
  /** `full` = mark + wordmark, `icon` = mark only. */
  variant?: 'full' | 'icon'
}

export function Logo({ variant = 'full', size = 36, tone = 'default', className }: LogoProps) {
  if (variant === 'icon') {
    return (
      <span className={cn('inline-flex', className)}>
        <LogoMark size={size} tone={tone} />
        <span className="sr-only">Uniquest</span>
      </span>
    )
  }

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark size={size} tone={tone} />
      <span
        className={cn(
          'text-[1.4rem] leading-none font-bold tracking-[-0.035em]',
          tone === 'inverse' ? 'text-white' : 'text-ink',
        )}
      >
        Uniquest
      </span>
    </span>
  )
}
