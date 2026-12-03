import { Check, Circle } from 'lucide-react'
import { PASSWORD_RULES } from '@/features/authentication/password'
import { cn } from '@/lib/utils'

/** Live checklist under a new password. */
export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="-mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem]">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value)
        return (
          <li
            key={rule.label}
            className={cn(
              'inline-flex items-center gap-1.5',
              ok ? 'font-medium text-success' : 'text-ink-secondary',
            )}
          >
            {ok ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Circle className="size-3" aria-hidden="true" />
            )}
            {rule.label}
            <span className="sr-only">{ok ? '(done)' : '(not yet)'}</span>
          </li>
        )
      })}
    </ul>
  )
}
