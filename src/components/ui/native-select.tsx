import { ChevronDown, type LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export interface NativeSelectProps extends ComponentProps<'select'> {
  icon?: LucideIcon
  wrapperClassName?: string
}

/**
 * Styled native <select>. Native controls give the best mobile pickers and
 * accessibility for free.
 */
export function NativeSelect({
  icon: Icon,
  className,
  wrapperClassName,
  children,
  ...props
}: NativeSelectProps) {
  return (
    <div className={cn('relative flex items-center', wrapperClassName)}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3.5 size-[1.1rem] text-primary"
          aria-hidden="true"
        />
      )}
      <select
        className={cn(
          'h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl border border-line bg-white pr-9 text-[0.9375rem] font-medium text-ink transition-[border-color,box-shadow]',
          'hover:border-primary/30 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/12 focus-visible:outline-none',
          Icon ? 'pl-10' : 'pl-3.5',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 size-4 text-ink-secondary"
        aria-hidden="true"
      />
    </div>
  )
}
