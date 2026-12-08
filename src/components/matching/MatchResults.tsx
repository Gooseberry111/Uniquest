import { ChevronDown, Info, Target } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { useUniversitySearch } from '@/features/discovery/queries'
import { parseUniversityFilters } from '@/features/discovery/filters'
import { CATEGORY_INFO, WEIGHT_LABEL } from '@/features/matching/engine'
import { useMatches, useReferences, type Matches } from '@/features/matching/queries'
import type { MatchCriteria, MatchResult, WeightKey } from '@/features/matching/types'
import { paths } from '@/routes/paths'
import { formatDate, pluralize } from '@/utils/format'
import { MatchCard } from './MatchCard'

const PER_GROUP = 6

function Group({
  title,
  description,
  results,
  note,
}: {
  title: string
  description: string
  results: readonly MatchResult[]
  note?: (r: MatchResult) => string | undefined
}) {
  const [all, setAll] = useState(false)
  const shown = all ? results : results.slice(0, PER_GROUP)
  return (
    <section aria-label={title}>
      <h2 className="text-xl font-bold tracking-tight text-ink">
        {title} <span className="text-base font-medium text-ink-secondary">{results.length}</span>
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">{description}</p>
      <ul className="mt-4 flex flex-col gap-4">
        {shown.map((r) => (
          <li key={r.candidate.id}>
            <MatchCard result={r} note={note?.(r)} />
          </li>
        ))}
      </ul>
      {results.length > shown.length && (
        <Button variant="outline" className="mt-4" onClick={() => setAll(true)}>
          Show {results.length - shown.length} more
        </Button>
      )}
    </section>
  )
}

function RuledOut({ results }: { results: readonly MatchResult[] }) {
  const [open, setOpen] = useState(false)
  if (!results.length) return null
  return (
    <section aria-label="Left out" className="border-t border-line pt-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 text-sm font-semibold text-ink hover:text-primary"
      >
        {pluralize(results.length, 'programme')} left out because you don’t meet a published
        requirement
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul className="mt-4 flex flex-col gap-4">
          {results.slice(0, 20).map((r) => (
            <li key={r.candidate.id}>
              <MatchCard result={r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function HowItWorks({ data }: { data: Matches }) {
  return (
    <details className="group rounded-[1.25rem] border border-line bg-white p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <Info className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="flex-1">How results are worked out</span>
        <ChevronDown
          className="size-4 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="mt-4 flex max-w-3xl flex-col gap-3 text-sm leading-relaxed text-ink-secondary">
        <p>
          <strong className="text-ink">Eligibility</strong> compares your qualification, grade and
          English with the requirements on record. We only compare grades in the same grading
          system. It isn’t an offer: the university decides, and it looks at more than this.
        </p>
        <p>
          <strong className="text-ink">The match percentage</strong> shows how closely a programme
          fits what you asked for. A high percentage doesn’t mean you’ll be admitted. It weighs:
        </p>
        <ul className="flex flex-wrap gap-2">
          {(Object.keys(data.weights) as WeightKey[]).map((k) => (
            <li
              key={k}
              className="rounded-full bg-lavender px-3 py-1 text-xs font-medium text-primary"
            >
              {WEIGHT_LABEL[k]} {data.weights[k]}%
            </li>
          ))}
        </ul>
        <p>
          Questions you skipped aren’t counted. A fact we don’t have on record counts half, and we
          say so.
        </p>
        {data.ratesDate && (
          <p>
            Amounts marked “about” are converted with central bank exchange rates from{' '}
            {formatDate(data.ratesDate)}.
          </p>
        )}
      </div>
    </details>
  )
}

/** No programmes to compare yet: show the universities we do have, without scores. */
function UniversitiesInstead({ criteria }: { criteria: MatchCriteria }) {
  const refs = useReferences()
  const slugs = refs?.countries.filter((c) => criteria.goals.countryIds.includes(c.id)) ?? []
  const params = new URLSearchParams(slugs.map((c) => ['country', c.slug]))
  const { data } = useUniversitySearch(parseUniversityFilters(params), 3)
  const anywhere = slugs.length === 0
  return (
    <div className="flex flex-col gap-8">
      <EmptyState
        icon={Target}
        titleAs="h2"
        title="No programmes to compare yet"
        description="We only publish programmes checked against the university’s official page, and none fit your degree and subjects so far. Try broader subjects, or come back later."
        action={
          <Button asChild variant="outline">
            <Link to={paths.programmes}>Browse all programmes</Link>
          </Button>
        }
        className="bg-white"
      />
      {data && data.items.length > 0 && (
        <section aria-labelledby="universities-instead">
          <h2 id="universities-instead" className="text-xl font-bold tracking-tight text-ink">
            {anywhere ? 'Universities on Uniquest' : 'Universities in your countries'}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            These aren’t matched to your answers. Their official websites list what they teach.
          </p>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((u) => (
              <li key={u.id}>
                <UniversityCard university={u} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export interface MatchResultsProps {
  criteria: MatchCriteria
  note?: (r: MatchResult) => string | undefined
  /** Rendered above the results once they are known. */
  header?: (data: Matches) => ReactNode
}

export function MatchResults({ criteria, note, header }: MatchResultsProps) {
  const { data, error, refetch } = useMatches(criteria)
  if (error)
    return (
      <ErrorState
        title="We couldn’t work out your matches"
        description={error.message}
        action={<Button onClick={refetch}>Try again</Button>}
      />
    )
  if (!data)
    return (
      <div className="flex flex-col gap-4" role="status">
        <span className="sr-only">Working out your matches</span>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-52 rounded-[1.25rem]" />
        ))}
      </div>
    )
  if (!data.checked) return <UniversitiesInstead criteria={criteria} />
  return (
    <div className="flex flex-col gap-10">
      {header?.(data)}
      <p className="-mb-4 text-sm text-ink-secondary">
        {data.checked < data.total
          ? `Compared the ${data.checked} closest of ${pluralize(data.total, 'programme')}. Choose fewer subjects to compare them all.`
          : `Compared ${pluralize(data.checked, 'programme')}.`}
      </p>
      {data.results.length === 0 && (
        <EmptyState
          icon={Target}
          titleAs="h2"
          title="Nothing fits your answers yet"
          description="You don’t meet a published requirement of the programmes we have. Open the list below to see which, or try another degree or subject."
          className="bg-white"
        />
      )}
      {data.groups.map((g) => (
        <Group key={g.category} {...CATEGORY_INFO[g.category]} results={g.results} note={note} />
      ))}
      <RuledOut results={data.ruledOut} />
      <HowItWorks data={data} />
    </div>
  )
}
