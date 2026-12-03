import { Flag } from '@/components/media/Flag'
import { ChipToggle } from '@/components/ui/choice'
import { Skeleton } from '@/components/ui/feedback'
import { useId, type ReactNode } from 'react'

export interface ChipOption {
  id: string
  label: string
  flag?: string
}

export interface ChoiceChipsProps {
  label: string
  hint?: ReactNode
  error?: string
  groups: readonly { name?: string; options: readonly ChipOption[] }[]
  value: readonly string[]
  onChange: (value: string[]) => void
  max: number
  loading?: boolean
}

/** Pick several options, grouped under small headings. */
export function ChoiceChips({
  label,
  hint,
  error,
  groups,
  value,
  onChange,
  max,
  loading,
}: ChoiceChipsProps) {
  const id = useId()
  const full = value.length >= max
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-hint`}
      className="flex flex-col gap-4"
    >
      <div>
        <p id={`${id}-label`} className="text-sm font-medium text-ink">
          {label}
        </p>
        <p id={`${id}-hint`} className="mt-1 text-[0.8125rem] text-ink-secondary">
          {hint} {value.length > 0 && `${value.length} of ${max} chosen.`}
        </p>
      </div>
      {loading ? (
        <Skeleton className="h-24" />
      ) : (
        groups
          .filter((g) => g.options.length > 0)
          .map((group) => (
            <div key={group.name ?? 'all'}>
              {group.name && (
                <p className="mb-2 text-xs font-semibold text-ink-secondary">{group.name}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {group.options.map((o) => {
                  const on = value.includes(o.id)
                  return (
                    <ChipToggle
                      key={o.id}
                      pressed={on}
                      disabled={!on && full}
                      className="disabled:opacity-40"
                      onPressedChange={(next) =>
                        onChange(next ? [...value, o.id] : value.filter((v) => v !== o.id))
                      }
                    >
                      {o.flag && <Flag iso2={o.flag} className="h-3" />}
                      {o.label}
                    </ChipToggle>
                  )
                })}
              </div>
            </div>
          ))
      )}
      {error && (
        <p role="alert" className="text-[0.8125rem] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
