import { AlertTriangle, Loader2, type LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { IconBadge } from './icon-badge'

/** Pulsing placeholder shown while content loads. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-lavender/70', className)}
      {...props}
    />
  )
}

export interface SpinnerProps {
  className?: string
  /** Accessible label announced to screen readers. */
  label?: string
}

export function Spinner({ className, label = 'Loading' }: SpinnerProps) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 className={cn('size-5 animate-spin text-primary', className)} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export interface EmptyStateProps {
  icon: LucideIcon
  title: string
  /** Heading level for the title. Use h1 when the empty state is the whole page. */
  titleAs?: 'h1' | 'h2' | 'h3'
  description?: ReactNode
  action?: ReactNode
  className?: string
}

/** Friendly placeholder for "no results" / "nothing saved yet" states. */
export function EmptyState({
  icon,
  title,
  titleAs: Title = 'h3',
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-panel border border-dashed border-line bg-surface px-6 py-12 text-center sm:py-16',
        className,
      )}
    >
      <IconBadge icon={icon} size="lg" />
      <Title className="mt-5 text-lg font-semibold tracking-tight text-ink">{title}</Title>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">{description}</p>
      )}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}

export interface ErrorStateProps {
  title?: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'Please try again. If the problem continues, refresh the page.',
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-panel border border-danger/20 bg-danger-soft/50 px-6 py-12 text-center',
        className,
      )}
    >
      <span className="inline-flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">{description}</p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}
