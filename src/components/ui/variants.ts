import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Shared style variants for UI primitives. Kept separate from the
 * component files so React Fast Refresh works (component modules
 * should only export components).
 */

export const buttonVariants = cva(
  [
    'relative inline-flex shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap select-none',
    'transition-[background-color,box-shadow,color,transform,border-color] duration-200',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-brand-gradient text-white shadow-glow hover:shadow-lift hover:brightness-110 active:scale-[0.98]',
        secondary: 'bg-lavender text-primary hover:bg-[#ddd2ff] active:scale-[0.98]',
        outline:
          'border border-line bg-white text-ink hover:border-primary/40 hover:bg-lavender-soft active:scale-[0.98]',
        ghost: 'text-ink hover:bg-lavender-soft hover:text-primary',
        link: 'h-auto px-0 text-primary underline-offset-4 hover:underline',
        danger: 'bg-danger text-white hover:bg-[#a51f32] active:scale-[0.98]',
      },
      size: {
        sm: 'h-9 rounded-xl px-3.5 text-sm [&_svg]:size-4',
        md: 'h-11 rounded-xl px-5 text-sm [&_svg]:size-4',
        lg: 'h-13 rounded-2xl px-7 text-base [&_svg]:size-5',
        icon: 'size-11 rounded-xl [&_svg]:size-5',
        'icon-sm': 'size-9 rounded-lg [&_svg]:size-4',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        brand: 'bg-lavender text-primary',
        soft: 'border border-lavender bg-white text-primary',
        neutral: 'bg-surface text-ink-secondary ring-1 ring-line ring-inset',
        success: 'bg-success-soft text-success',
        warning: 'bg-warning-soft text-warning',
        danger: 'bg-danger-soft text-danger',
        info: 'bg-info-soft text-info',
      },
      size: {
        sm: 'px-2.5 py-0.5 text-xs',
        md: 'px-3 py-1 text-[0.8125rem]',
      },
    },
    defaultVariants: { variant: 'brand', size: 'sm' },
  },
)

export const inputBaseClass = cn(
  'w-full min-w-0 rounded-xl border border-line bg-white px-4 text-[0.9375rem] text-ink',
  'transition-[border-color,box-shadow] duration-150 placeholder:text-ink-muted',
  'hover:border-primary/30',
  'focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/12 focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60',
  'aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/15',
)

/** Table header and cell styles for data tables on detail pages. */
export const tableHeadCell =
  'border-b border-line bg-surface px-4 py-3 text-xs font-semibold tracking-wide text-ink-secondary uppercase first:rounded-tl-xl last:rounded-tr-xl'
export const tableCell = 'border-b border-line px-4 py-3.5 align-top text-ink'
