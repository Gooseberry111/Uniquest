import { Check } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: ReactNode
  description?: ReactNode
}

/** Accessible checkbox: a real <input type="checkbox"> with a custom visual. */
export function Checkbox({ label, description, className, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        'group flex cursor-pointer items-start gap-3 rounded-xl py-1.5 text-sm text-ink select-none',
        props.disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <span className="relative mt-px inline-flex size-[1.125rem] shrink-0">
        <input
          type="checkbox"
          className="peer absolute inset-0 cursor-pointer opacity-0"
          {...props}
        />
        <span className="pointer-events-none inline-flex size-full items-center justify-center rounded-[0.35rem] border border-[#cfc8e6] bg-white transition-colors group-hover:border-primary/60 peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
          <Check className="size-3 text-white" strokeWidth={3.5} aria-hidden="true" />
        </span>
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="leading-tight font-medium">{label}</span>
        {description && <span className="text-xs text-ink-secondary">{description}</span>}
      </span>
    </label>
  )
}

export interface ChipToggleProps extends Omit<ComponentProps<'button'>, 'onChange'> {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
}

/** Pill-shaped toggle button (aria-pressed) for compact multi-select filters. */
export function ChipToggle({
  pressed,
  onPressedChange,
  className,
  children,
  ...props
}: ChipToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors',
        pressed
          ? 'border-primary bg-primary text-white shadow-glow'
          : 'border-line bg-white text-ink hover:border-primary/40 hover:bg-lavender-soft',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
