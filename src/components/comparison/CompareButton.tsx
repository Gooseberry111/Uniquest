import { Check, GitCompareArrows } from 'lucide-react'
import {
  MAX_COMPARED,
  selection,
  useSelection,
  type ComparisonKind,
} from '@/features/comparison/selection'
import { cn } from '@/lib/utils'

/** Adds something to the comparison, or takes it out again. */
export function CompareButton({
  kind,
  slug,
  name,
  variant = 'icon',
  className,
}: {
  kind: ComparisonKind
  slug: string
  name: string
  variant?: 'icon' | 'full'
  className?: string
}) {
  const items = useSelection()[kind]
  const on = items.some((i) => i.slug === slug)
  const full = !on && items.length >= MAX_COMPARED
  const Icon = on ? Check : GitCompareArrows
  const title = full
    ? `You can compare up to ${MAX_COMPARED}. Remove one first.`
    : on
      ? 'Remove from comparison'
      : 'Add to comparison'
  return (
    <button
      type="button"
      // With text, the changing label already says it.
      aria-pressed={variant === 'icon' ? on : undefined}
      aria-label={variant === 'icon' ? `Compare ${name}` : undefined}
      title={title}
      disabled={full}
      onClick={() => selection.toggle(kind, { slug, name })}
      className={cn(
        'inline-flex items-center justify-center border transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'icon'
          ? 'size-10 rounded-full'
          : 'h-11 gap-2 rounded-xl px-4 text-sm font-semibold',
        on
          ? 'border-primary bg-primary text-white hover:bg-primary-deep'
          : variant === 'icon'
            ? 'border-line bg-white/90 text-ink-secondary backdrop-blur hover:border-primary/40 hover:text-primary'
            : 'border-line bg-white text-ink hover:border-primary/40 hover:bg-lavender-soft hover:text-primary',
        className,
      )}
    >
      <Icon className={variant === 'icon' ? 'size-[1.05rem]' : 'size-4'} aria-hidden="true" />
      {variant === 'full' && (on ? 'In your comparison' : 'Compare')}
    </button>
  )
}
