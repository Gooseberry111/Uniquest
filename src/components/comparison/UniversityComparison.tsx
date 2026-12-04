import { Calculator, ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { RateNotes } from '@/components/calculator/CostResults'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { DEGREE_LEVELS, INSTITUTION_TYPE_LABEL } from '@/constants/catalog'
import { lowest, monthlyLiving } from '@/features/comparison/rows'
import type { UniversityFacts } from '@/features/facts/types'
import { convert, NO_RATES, rateBetween, type Rates } from '@/features/finances/currency'
import { calculatorUrl, paths } from '@/routes/paths'
import { formatMoney, formatMonthList, pluralize } from '@/utils/format'
import { ComparisonTable, type ComparisonGroup } from './ComparisonTable'

export function UniversityComparison({
  items,
  currency,
  rates = NO_RATES,
  onRemove,
}: {
  items: readonly UniversityFacts[]
  currency: string
  rates?: Rates
  onRemove: (slug: string) => void
}) {
  const money = (n: number) => formatMoney(Math.round(n), currency)
  const tuition = items.map((u) => {
    if (!u.tuitionEur) return null
    const min = convert(u.tuitionEur.min, 'EUR', currency, rates)
    const max = convert(u.tuitionEur.max, 'EUR', currency, rates)
    return min === null || max === null ? null : { min, max }
  })
  const living = items.map((u) => monthlyLiving(u.living, currency, rates))

  const groups: ComparisonGroup[] = [
    {
      title: 'University',
      rows: [
        { label: 'Type', cells: items.map((u) => INSTITUTION_TYPE_LABEL[u.institutionType]) },
        { label: 'Founded', cells: items.map((u) => u.foundedYear && String(u.foundedYear)) },
        {
          label: 'International students',
          cells: items.map((u) =>
            u.acceptsInternational === null
              ? null
              : u.acceptsInternational
                ? 'Accepted'
                : 'Not accepted',
          ),
        },
        {
          label: 'Website',
          cells: items.map((u) =>
            u.websiteUrl ? (
              <a
                key={u.id}
                href={u.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
              >
                Official website
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null,
          ),
        },
      ],
    },
    {
      title: 'Programmes on Uniquest',
      rows: [
        {
          label: 'Programmes',
          cells: items.map((u) =>
            u.programmeCount ? pluralize(u.programmeCount, 'programme') : 'None listed yet',
          ),
        },
        {
          label: 'Degrees',
          cells: items.map(
            (u) =>
              DEGREE_LEVELS.filter((l) => u.degreeLevels.includes(l.code))
                .map((l) => l.name)
                .join(', ') || null,
          ),
        },
        { label: 'Subjects', cells: items.map((u) => u.subjects.join(', ') || null) },
        { label: 'Taught in', cells: items.map((u) => u.languages.join(', ') || null) },
        { label: 'Start months', cells: items.map((u) => formatMonthList(u.intakeMonths)) },
      ],
    },
    {
      title: 'Costs',
      rows: [
        {
          label: 'International tuition',
          cells: tuition.map((t, i) =>
            t === null ? null : t.max === 0 ? (
              'No tuition fee'
            ) : (
              <span key={items[i]!.id} className="font-semibold">
                {Math.round(t.min) === Math.round(t.max)
                  ? money(t.min)
                  : `${money(t.min)} to ${money(t.max)}`}{' '}
                <span className="font-normal text-ink-secondary">a year</span>
              </span>
            ),
          ),
          best: lowest(tuition.map((t) => t && t.min)),
        },
        {
          label: 'Living costs (estimate)',
          cells: living.map((l) => l && `${money(l.min)} to ${money(l.max)} a month`),
          best: lowest(living.map((l) => l && l.min + l.max)),
        },
        {
          label: 'Open scholarships',
          cells: items.map((u) =>
            u.scholarshipCount ? (
              <Link
                key={u.id}
                to={`${paths.scholarships}?university=${u.slug}&open=1`}
                className="font-semibold text-primary hover:underline"
              >
                {pluralize(u.scholarshipCount, 'scholarship')}
              </Link>
            ) : (
              'None on record'
            ),
          ),
        },
        {
          label: 'Work it out',
          cells: items.map((u) => (
            <Link
              key={u.id}
              to={calculatorUrl({ university: u.slug })}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
            >
              <Calculator className="size-4" aria-hidden="true" />
              Cost calculator
            </Link>
          )),
        },
      ],
    },
    {
      title: 'Record',
      rows: [
        {
          label: 'Checked',
          cells: items.map((u) => <VerificationBadge key={u.id} verification={u.verification} />),
        },
      ],
    },
  ]
  const currencies = new Set(items.flatMap((u) => u.living.map((l) => l.currency)))
  if (items.some((u) => u.tuitionEur)) currencies.add('EUR')

  return (
    <div className="flex flex-col gap-5">
      <ComparisonTable
        caption="Universities side by side"
        columns={items.map((u) => ({
          key: u.id,
          name: u.name,
          to: paths.university(u.slug),
          detail: (
            <span className="flex items-center gap-1.5">
              {[u.cityName, u.country.name].filter(Boolean).join(', ')}
              <Flag iso2={u.country.iso2} className="h-3" />
            </span>
          ),
          onRemove: () => onRemove(u.slug),
        }))}
        groups={groups}
      />
      <RateNotes
        rates={[...currencies].flatMap((from) => rateBetween(from, currency, rates) ?? [])}
      />
    </div>
  )
}
