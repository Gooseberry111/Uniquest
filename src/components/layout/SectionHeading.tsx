import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SectionHeadingProps {
  title: ReactNode
  eyebrow?: ReactNode
  description?: ReactNode
  /** Optional element aligned right on desktop (e.g. "View all" link). */
  action?: ReactNode
  align?: 'left' | 'center'
  /** Heading level. Keep the document outline correct. */
  as?: 'h1' | 'h2' | 'h3'
  className?: string
}

export function SectionHeading({
  title,
  eyebrow,
  description,
  action,
  align = 'left',
  as: Heading = 'h2',
  className,
}: SectionHeadingProps) {
  const centered = align === 'center'
  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        !centered && action && 'sm:flex-row sm:items-end sm:justify-between',
        centered && 'items-center text-center',
        className,
      )}
    >
      <div className={cn('flex max-w-2xl flex-col gap-2.5', centered && 'items-center')}>
        {eyebrow && (
          <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
            {eyebrow}
          </p>
        )}
        <Heading className="text-section-sm font-bold text-ink sm:text-section">{title}</Heading>
        {description && (
          <p className="text-[0.9375rem] leading-relaxed text-ink-secondary sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
