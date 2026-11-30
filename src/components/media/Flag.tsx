import { flagUrl } from '@/lib/flags'
import { cn } from '@/lib/utils'

export interface FlagProps {
  iso2: string
  /** Accessible name. Omit when the country name is already visible next to the flag. */
  label?: string
  className?: string
}

/** 3:2 country flag. Decorative unless a label is given. */
export function Flag({ iso2, label, className }: FlagProps) {
  const url = flagUrl(iso2)
  if (!url) return null
  return (
    <img
      src={url}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={24}
      height={16}
      loading="lazy"
      decoding="async"
      className={cn(
        'inline-block aspect-[3/2] h-4 w-auto shrink-0 rounded-[3px] object-cover shadow-[0_0_0_1px_rgb(23_19_59/0.08)]',
        className,
      )}
    />
  )
}
