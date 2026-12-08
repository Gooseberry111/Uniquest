import { Plus, Search } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import type { ComparisonKind, Pick } from '@/features/comparison/selection'
import { parseProgrammeFilters, parseUniversityFilters } from '@/features/discovery/filters'
import { useProgrammeSearch, useUniversitySearch } from '@/features/discovery/queries'

function useDebounced(value: string, ms = 250) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

interface Option extends Pick {
  detail: string
}

const SHOWN = 6

function useOptions(kind: ComparisonKind, text: string) {
  const query = new URLSearchParams({ q: text })
  const programmes = useProgrammeSearch(parseProgrammeFilters(query), { pageSize: 12 })
  const universities = useUniversitySearch(parseUniversityFilters(query), 12)
  if (kind === 'programmes')
    return {
      isPending: programmes.isPending,
      error: programmes.error,
      options: programmes.data?.items.map((p): Option => ({
        slug: p.slug,
        name: p.title,
        detail: `${p.university.name}, ${p.country.name}`,
      })),
    }
  return {
    isPending: universities.isPending,
    error: universities.error,
    options: universities.data?.items.map((u): Option => ({
      slug: u.slug,
      name: u.name,
      detail: [u.cityName, u.country.name].filter(Boolean).join(', '),
    })),
  }
}

/** Search box with matching records underneath. One click adds one. */
export function AddToComparison({
  kind,
  picked,
  title,
  onAdd,
}: {
  kind: ComparisonKind
  picked: readonly string[]
  title?: string
  onAdd: (item: Pick) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const noun = kind === 'programmes' ? 'programme' : 'university'
  const { options, isPending, error } = useOptions(kind, useDebounced(text.trim()))
  const free = (options ?? []).filter((o) => !picked.includes(o.slug)).slice(0, SHOWN)
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-7"
    >
      <h2 id={`${id}-title`} className="text-lg font-bold tracking-tight text-ink">
        {title ?? (picked.length ? `Add another ${noun}` : `Choose a ${noun} to start`)}
      </h2>
      <div className="relative mt-4 max-w-xl">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-primary"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label={`Search for a ${noun}`}
          placeholder={
            kind === 'programmes'
              ? 'Programme, university or country'
              : 'University, city or country'
          }
          maxLength={120}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="pl-11"
        />
      </div>
      <div aria-live="polite">
        {error ? (
          <p className="mt-4 text-sm font-medium text-danger">{error.message}</p>
        ) : free.length ? (
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {free.map((o) => (
              <li key={o.slug}>
                <button
                  type="button"
                  onClick={() => {
                    onAdd({ slug: o.slug, name: o.name })
                    setText('')
                  }}
                  className="group flex h-full w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-lavender-soft"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      <span className="sr-only">{title ? 'Choose' : 'Add'} </span>
                      {o.name}
                    </span>
                    <span className="block truncate text-xs text-ink-secondary">{o.detail}</span>
                  </span>
                  <Plus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          !isPending && (
            <p className="mt-4 text-sm text-ink-secondary">
              {text.trim()
                ? `No published ${noun} matches “${text.trim()}”.`
                : `There is no ${picked.length ? 'other ' : ''}published ${noun} to add yet.`}
            </p>
          )
        )}
      </div>
    </section>
  )
}
