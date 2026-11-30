import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Flag } from '@/components/media/Flag'
import { Checkbox, ChipToggle } from '@/components/ui/choice'
import { NativeSelect } from '@/components/ui/native-select'
import { withParams } from '@/features/discovery/filters'
import type { FilterDef } from '@/features/discovery/filter-defs'
import { cn } from '@/lib/utils'

export interface FilterPanelProps {
  defs: readonly FilterDef[]
  value: URLSearchParams
  onChange: (next: URLSearchParams) => void
  className?: string
}

function values(sp: URLSearchParams, key: string): string[] {
  return sp
    .getAll(key)
    .flatMap((v) => v.split(','))
    .filter(Boolean)
}

function toggle(sp: URLSearchParams, key: string, value: string, on: boolean): URLSearchParams {
  const current = values(sp, key)
  const next = on ? [...current, value] : current.filter((v) => v !== value)
  return withParams(sp, { [key]: next })
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="border-b border-line py-5 first:pt-0 last:border-b-0">
      <h3 id={id} className="mb-3 text-[0.8125rem] font-semibold tracking-wide text-ink uppercase">
        {title}
      </h3>
      {children}
    </section>
  )
}

function MultiCheckbox({
  def,
  value,
  onChange,
}: {
  def: Extract<FilterDef, { kind: 'multi' }>
  value: URLSearchParams
  onChange: (n: URLSearchParams) => void
}) {
  const selected = values(value, def.key)
  const [expanded, setExpanded] = useState(false)
  const limit = def.collapseAfter ?? Infinity
  // Always show selected options, even when collapsed.
  const visible = expanded
    ? def.options
    : def.options.filter((o, i) => i < limit || selected.includes(o.value))
  const hidden = def.options.length - visible.length

  return (
    <div className="flex flex-col gap-0.5">
      {visible.map((option) => (
        <Checkbox
          key={option.value}
          checked={selected.includes(option.value)}
          onChange={(e) => onChange(toggle(value, def.key, option.value, e.target.checked))}
          className={cn(option.depth && 'pl-6 text-ink-secondary')}
          label={
            <span className="inline-flex items-center gap-2">
              {option.flag && <Flag iso2={option.flag} className="h-3.5" />}
              {option.label}
            </span>
          }
        />
      ))}
      {(hidden > 0 || expanded) && def.options.length > limit && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 inline-flex items-center gap-1 self-start rounded-lg text-sm font-semibold text-primary hover:underline"
          aria-expanded={expanded}
        >
          {expanded ? 'Show fewer' : `Show ${hidden} more`}
          <ChevronDown
            className={cn('size-4 transition-transform', expanded && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
      )}
    </div>
  )
}

/** Renders filter controls from definitions. Fully controlled by URLSearchParams. */
export function FilterPanel({ defs, value, onChange, className }: FilterPanelProps) {
  return (
    <div className={className}>
      {defs.map((def) => (
        <Section key={def.key} title={def.title}>
          {def.kind === 'multi' && def.display === 'checkbox' && (
            <MultiCheckbox def={def} value={value} onChange={onChange} />
          )}
          {def.kind === 'multi' && def.display === 'chips' && (
            <div className="flex flex-wrap gap-2">
              {def.options.map((option) => {
                const pressed = values(value, def.key).includes(option.value)
                return (
                  <ChipToggle
                    key={option.value}
                    pressed={pressed}
                    onPressedChange={(on) => onChange(toggle(value, def.key, option.value, on))}
                  >
                    {option.label}
                  </ChipToggle>
                )
              })}
            </div>
          )}
          {def.kind === 'single' && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={def.title}>
              {def.options.map((option) => {
                const pressed = value.get(def.key) === option.value
                return (
                  <ChipToggle
                    key={option.value}
                    pressed={pressed}
                    onPressedChange={(on) =>
                      onChange(withParams(value, { [def.key]: on ? option.value : null }))
                    }
                  >
                    {option.label}
                  </ChipToggle>
                )
              })}
            </div>
          )}
          {def.kind === 'flag' && (
            <Checkbox
              checked={value.get(def.key) === '1'}
              onChange={(e) => onChange(withParams(value, { [def.key]: e.target.checked }))}
              label={def.label}
              description={def.description}
            />
          )}
          {def.kind === 'select' && (
            <NativeSelect
              aria-label={def.title}
              value={value.get(def.key) ?? ''}
              onChange={(e) => onChange(withParams(value, { [def.key]: e.target.value || null }))}
            >
              <option value="">{def.placeholder}</option>
              {def.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Section>
      ))}
    </div>
  )
}
