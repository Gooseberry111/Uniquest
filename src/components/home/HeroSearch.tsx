import { Globe, GraduationCap, Search } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { COUNTRIES_BY_REGION, DEGREE_LEVELS } from '@/constants/catalog'
import { withParams } from '@/features/discovery/filters'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

const segmentSelect =
  'h-12 w-full cursor-pointer appearance-none truncate rounded-xl bg-surface pr-2 pl-9 text-sm font-medium text-ink outline-none transition-colors hover:bg-lavender-soft focus-visible:ring-2 focus-visible:ring-primary md:h-11 md:rounded-lg md:bg-transparent md:pr-2 md:pl-10'

/** Hero search: free text plus degree level and preferred country. */
export function HeroSearch({ className }: { className?: string }) {
  const navigate = useNavigate()
  const id = useId()
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('')
  const [country, setCountry] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = withParams(new URLSearchParams(), {
      q: q.trim(),
      level,
      country,
    })
    const search = params.toString()
    navigate(search ? `${paths.universities}?${search}` : paths.universities)
  }

  return (
    <form
      role="search"
      aria-label="Search universities"
      onSubmit={handleSubmit}
      className={cn(
        'grid gap-2 rounded-[1.35rem] border border-white/80 bg-white/95 p-2 shadow-lift backdrop-blur-xl',
        'md:flex md:items-center md:gap-0 md:rounded-2xl md:p-1.5',
        'transition-shadow focus-within:shadow-[0_24px_50px_-20px_rgb(50_17_140/0.35)]',
        className,
      )}
    >
      <div className="relative flex min-w-0 flex-1 items-center">
        <label htmlFor={`${id}-q`} className="sr-only">
          Search universities, countries or programmes
        </label>
        <Search
          className="pointer-events-none absolute left-3.5 size-5 text-ink-secondary"
          aria-hidden="true"
        />
        <input
          id={`${id}-q`}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search universities, countries or programs..."
          autoComplete="off"
          enterKeyHint="search"
          maxLength={120}
          className="h-12 w-full min-w-0 rounded-xl bg-transparent pr-3 pl-11 text-[0.9375rem] text-ink placeholder:text-ink-muted focus:outline-none md:h-11 md:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      <span className="mx-1 hidden h-7 w-px shrink-0 bg-line md:block" aria-hidden="true" />

      <div className="grid grid-cols-2 gap-2 md:flex md:w-auto md:gap-0">
        <div className="relative flex items-center md:w-35">
          <GraduationCap
            className="pointer-events-none absolute left-3 size-[1.1rem] text-primary md:left-3.5"
            aria-hidden="true"
          />
          <label htmlFor={`${id}-level`} className="sr-only">
            Degree level
          </label>
          <select
            id={`${id}-level`}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className={segmentSelect}
          >
            <option value="">Degree level</option>
            {DEGREE_LEVELS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <span
          className="mx-1 hidden h-7 w-px shrink-0 self-center bg-line md:block"
          aria-hidden="true"
        />

        <div className="relative flex items-center md:w-44">
          <Globe
            className="pointer-events-none absolute left-3 size-[1.1rem] text-primary md:left-3.5"
            aria-hidden="true"
          />
          <label htmlFor={`${id}-country`} className="sr-only">
            Preferred country
          </label>
          <select
            id={`${id}-country`}
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={segmentSelect}
          >
            <option value="">Preferred country</option>
            {COUNTRIES_BY_REGION.map(({ region, countries }) => (
              <optgroup key={region} label={region}>
                {countries.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-12 w-full rounded-xl md:ml-1 md:h-11 md:w-auto md:px-7"
      >
        <Search className="md:hidden" aria-hidden="true" />
        Search
      </Button>
    </form>
  )
}
