import { Check, ChevronDown, Globe } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { LANGUAGES } from '@/constants/site'
import { cn } from '@/lib/utils'

/**
 * Interface language selector. English is the only language at launch;
 * the menu says so instead of offering options that do nothing.
 */
export function LanguageMenu({
  className,
  compact = false,
}: {
  className?: string
  compact?: boolean
}) {
  const current = LANGUAGES[0]

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(
          'inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-ink transition-colors',
          'hover:bg-lavender-soft hover:text-primary data-[state=open]:bg-lavender-soft data-[state=open]:text-primary',
          className,
        )}
        // Starts with what is shown, so voice control users can say it.
        aria-label={
          compact ? `Language: ${current.label}` : `${current.short}, language: ${current.label}`
        }
      >
        <Globe className="size-[1.15rem]" aria-hidden="true" />
        {!compact && (
          <>
            <span>{current.short}</span>
            <ChevronDown className="size-3.5 opacity-60" aria-hidden="true" />
          </>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          className="z-50 min-w-56 rounded-2xl border border-line bg-white/95 p-1.5 shadow-lift backdrop-blur-xl data-[state=open]:animate-fade-in"
        >
          <DropdownMenu.Label className="px-3 pt-1.5 pb-1 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase">
            Language
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={current.code}>
            {LANGUAGES.map((lang) => (
              <DropdownMenu.RadioItem
                key={lang.code}
                value={lang.code}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink outline-none data-highlighted:bg-lavender-soft data-highlighted:text-primary"
              >
                {lang.label}
                <DropdownMenu.ItemIndicator>
                  <Check className="size-4 text-primary" aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
          <p className="px-3 pt-1 pb-2 text-xs leading-relaxed text-ink-secondary">
            More languages are planned.
          </p>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
