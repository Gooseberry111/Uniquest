import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Accessible slide-over panel (focus-trapped, Esc to close, scroll-locked).
 * `side="left"` for every menu (all menu buttons sit on the left), `side="right"` for
 * side panels, `side="bottom"` for mobile filter bottom sheets.
 */
export const Sheet = Dialog.Root
export const SheetTrigger = Dialog.Trigger
export const SheetClose = Dialog.Close

const sideClasses = {
  left: 'inset-y-0 left-0 h-dvh w-[min(20rem,86vw)] rounded-r-[1.75rem] border-r data-[state=open]:animate-slide-in-left',
  right:
    'inset-y-0 right-0 h-dvh w-[min(22rem,88vw)] border-l data-[state=open]:animate-slide-in-right',
  bottom:
    'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-panel border-t data-[state=open]:animate-slide-in-bottom',
} as const

export interface SheetContentProps extends ComponentProps<typeof Dialog.Content> {
  side?: keyof typeof sideClasses
  title: string
  /** Visually hide the title (it is still announced to screen readers). */
  hideTitle?: boolean
  description?: ReactNode
  header?: ReactNode
}

export function SheetContent({
  side = 'right',
  title,
  hideTitle = false,
  description,
  header,
  className,
  children,
  ...props
}: SheetContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
      <Dialog.Content
        className={cn(
          'fixed z-50 flex flex-col border-line bg-white shadow-lift focus:outline-none',
          sideClasses[side],
          className,
        )}
        {...(description ? {} : { 'aria-describedby': undefined })}
        {...props}
      >
        <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-2">
          {header ?? null}
          <Dialog.Title className={cn('text-lg font-semibold text-ink', hideTitle && 'sr-only')}>
            {title}
          </Dialog.Title>
          <Dialog.Close
            className="-mr-1.5 ml-auto inline-flex size-10 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-lavender-soft hover:text-primary"
            aria-label="Close"
          >
            <X className="size-5" aria-hidden="true" />
          </Dialog.Close>
        </div>
        {description && (
          <Dialog.Description className="px-5 text-sm text-ink-secondary">
            {description}
          </Dialog.Description>
        )}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}
