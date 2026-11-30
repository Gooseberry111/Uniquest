import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

const iconBadgeVariants = cva('inline-flex shrink-0 items-center justify-center rounded-full', {
  variants: {
    tone: {
      lavender: 'bg-lavender text-primary',
      soft: 'bg-lavender-soft text-primary',
      solid: 'bg-brand-gradient text-white',
      white: 'bg-white text-primary shadow-soft',
    },
    size: {
      sm: 'size-9 [&_svg]:size-4',
      md: 'size-12 [&_svg]:size-5',
      lg: 'size-14 [&_svg]:size-6',
    },
  },
  defaultVariants: { tone: 'lavender', size: 'md' },
})

export interface IconBadgeProps extends VariantProps<typeof iconBadgeVariants> {
  icon: LucideIcon
  className?: string
}

/** Circular lavender icon container used on feature cards and empty states. */
export function IconBadge({ icon: Icon, tone, size, className }: IconBadgeProps) {
  return (
    <span className={cn(iconBadgeVariants({ tone, size }), className)} aria-hidden="true">
      <Icon strokeWidth={2} />
    </span>
  )
}
