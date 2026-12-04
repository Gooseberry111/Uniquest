import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { tableCell, tableHeadCell } from '@/components/ui/variants'
import { DEGREE_LEVELS, INSTITUTION_TYPE_LABEL } from '@/constants/catalog'
import type { AssistantBlock, CountryCost } from '@/features/assistant/respond'
import { describeCriteria } from '@/features/matching/criteria'
import { useMatches, useReferences } from '@/features/matching/queries'
import type { MatchCriteria } from '@/features/matching/types'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { UniversitySummary } from '@/types/catalog'
import { formatMoney, pluralize } from '@/utils/format'
import { MatchCard } from './MatchCard'

/** Records shown under the assistant's answers. */

interface BlockProps {
  block: AssistantBlock
  onOpenMatches: (criteria: MatchCriteria) => void
}

function Matches({
  criteria,
  onOpen,
}: {
  criteria: MatchCriteria
  onOpen: BlockProps['onOpenMatches']
}) {
  const { data, error } = useMatches(criteria)
  const refs = useReferences()
  if (error) return <p className="text-sm font-medium text-danger">{error.message}</p>
  if (!data || !refs) return <Skeleton className="h-40" />
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold text-ink-secondary">What I used</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {describeCriteria(criteria, refs).map((u) => (
            <li
              key={`${u.section}-${u.text}`}
              className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink"
            >
              {u.text}
            </li>
          ))}
        </ul>
      </div>
      {data.results.slice(0, 3).map((r) => (
        <MatchCard key={r.candidate.id} result={r} compact />
      ))}
      <p className="text-sm text-ink">
        {data.results.length
          ? `${pluralize(data.results.length, 'programme')} could fit.`
          : data.checked
            ? 'None of the published programmes fit these answers.'
            : 'No published programmes fit this degree and these subjects yet.'}
      </p>
      <Button size="sm" variant="secondary" className="self-start" onClick={() => onOpen(criteria)}>
        {data.results.length ? 'See all results and reasons' : 'Open the results'}
        <ArrowRight aria-hidden="true" />
      </Button>
    </div>
  )
}

const COMPARED: readonly [string, (u: UniversitySummary) => string][] = [
  ['Where', (u) => [u.cityName, u.country.name].filter(Boolean).join(', ')],
  ['Type', (u) => INSTITUTION_TYPE_LABEL[u.institutionType]],
  [
    'Degrees',
    (u) =>
      DEGREE_LEVELS.filter((l) => u.degreeLevels.includes(l.code))
        .map((l) => l.name)
        .join(', ') || 'Not on record',
  ],
  ['Programmes', (u) => (u.programmeCount ? String(u.programmeCount) : 'None listed yet')],
  [
    'International tuition',
    (u) =>
      u.minAnnualTuitionEur === null
        ? 'Not on record'
        : u.minAnnualTuitionEur === 0
          ? 'No tuition fee'
          : `From ${formatMoney(u.minAnnualTuitionEur, 'EUR')} a year`,
  ],
  ['Scholarships', (u) => (u.hasScholarships ? 'On record' : 'None on record')],
]

function Comparison({ items }: { items: readonly UniversitySummary[] }) {
  return (
    <div
      className="overflow-x-auto rounded-2xl border border-line bg-white"
      tabIndex={0}
      role="region"
      aria-label="Comparison"
    >
      <table className={cn('w-full text-left text-sm', items.length > 1 && 'min-w-[34rem]')}>
        <thead>
          <tr>
            <td className={tableHeadCell} />
            {items.map((u) => (
              <th
                key={u.id}
                scope="col"
                className={cn(tableHeadCell, 'text-sm tracking-normal normal-case')}
              >
                <Link to={paths.university(u.slug)} className="text-primary hover:underline">
                  {u.name}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARED.map(([label, value]) => (
            <tr key={label}>
              <th scope="row" className={`${tableCell} font-semibold`}>
                {label}
              </th>
              {items.map((u) => (
                <td key={u.id} className={tableCell}>
                  {value(u)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Costs({ items }: { items: readonly CountryCost[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((c) => (
        <li key={c.slug} className="rounded-2xl border border-line bg-white p-4 text-sm">
          <Link to={paths.country(c.slug)} className="font-semibold text-primary hover:underline">
            {c.name}
          </Link>
          <dl className="mt-2 flex flex-col gap-1.5">
            <div>
              <dt className="inline font-medium text-ink">Living costs: </dt>
              <dd className="inline text-ink-secondary">{c.living ?? 'Not on record yet.'}</dd>
            </div>
            <div>
              <dt className="inline font-medium text-ink">Tuition: </dt>
              <dd className="inline text-ink-secondary">{c.tuition ?? 'Not on record yet.'}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  )
}

const GRID = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'

export function AssistantBlockView({ block, onOpenMatches }: BlockProps) {
  switch (block.kind) {
    case 'matches':
      return <Matches criteria={block.criteria} onOpen={onOpenMatches} />
    case 'programmes':
      return (
        <div className={GRID}>
          {block.items.map((p) => (
            <ProgrammeCard key={p.id} programme={p} />
          ))}
        </div>
      )
    case 'universities':
      return (
        <div className={GRID}>
          {block.items.map((u) => (
            <UniversityCard key={u.id} university={u} />
          ))}
        </div>
      )
    case 'scholarships':
      return (
        <div className={GRID}>
          {block.items.map((s) => (
            <ScholarshipCard key={s.id} scholarship={s} />
          ))}
        </div>
      )
    case 'compare':
      return <Comparison items={block.items} />
    case 'costs':
      return <Costs items={block.items} />
  }
}
