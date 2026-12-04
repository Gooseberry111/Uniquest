import { Calculator } from 'lucide-react'
import { Link } from 'react-router'
import { RateNotes } from '@/components/calculator/CostResults'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { EligibilityBadge } from '@/components/matching/EligibilityBadge'
import { Flag } from '@/components/media/Flag'
import { DeadlineText } from '@/components/programmes/ProgrammeCard'
import {
  INSTITUTION_TYPE_LABEL,
  LANGUAGE_TEST_LABEL,
  STUDENT_CATEGORY_LABEL,
} from '@/constants/catalog'
import { lowest, monthlyLiving } from '@/features/comparison/rows'
import type { ProgrammeFacts } from '@/features/facts/types'
import { convert, NO_RATES, rateBetween, type Rates } from '@/features/finances/currency'
import { recordedCost } from '@/features/finances/costs'
import { matchOne } from '@/features/matching/engine'
import { feeCategory, pickFee } from '@/features/matching/finance'
import { matchContext, useMatchingSettings, useReferences } from '@/features/matching/queries'
import type { MatchCriteria } from '@/features/matching/types'
import { describeMinimum, QUALIFICATIONS } from '@/features/student/grades'
import { calculatorUrl, finderUrl, paths } from '@/routes/paths'
import { formatDuration, formatFee, formatMoney, formatMonthList } from '@/utils/format'
import { ComparisonTable, type ComparisonGroup } from './ComparisonTable'

const Lines = ({ items }: { items: string[] }) => (
  <ul className="flex flex-col gap-1.5">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
)

/** Next deadline that applies to this student. */
function nextDeadline(p: ProgrammeFacts, nationality: string | null): string | null {
  const category = feeCategory(nationality, p.country.iso2)
  const today = new Date().toISOString().slice(0, 10)
  return (
    p.intakes
      .filter((i) => i.deadline && (!i.appliesTo || i.appliesTo === category))
      .map((i) => i.deadline!)
      .sort()
      .find((d) => d >= today) ?? null
  )
}

export function ProgrammeComparison({
  items,
  currency,
  rates = NO_RATES,
  answers,
  onRemove,
}: {
  items: readonly ProgrammeFacts[]
  currency: string
  rates?: Rates
  /** What the student told us, or null when they haven't yet. */
  answers: MatchCriteria | null
  onRemove: (slug: string) => void
}) {
  const refs = useReferences()
  const { data: settings } = useMatchingSettings()
  const nationality = answers?.budget.nationality ?? null
  const money = (n: number) => formatMoney(Math.round(n), currency)

  const fees = items.map((p) => pickFee(p.tuition, feeCategory(nationality, p.country.iso2)))
  const yearlyFees = fees.map((f) =>
    f?.fee.annual == null ? null : convert(f.fee.annual, f.fee.currency, currency, rates),
  )
  const living = items.map((p) => monthlyLiving(p.living, currency, rates))
  const costs = items.map((p) => recordedCost(p, nationality, currency, rates))
  const matches =
    answers && refs && settings
      ? items.map((p) => matchOne(p, answers, matchContext(refs, settings.weights, rates)))
      : null

  const groups: ComparisonGroup[] = [
    ...(matches
      ? [
          {
            title: 'How it fits you',
            rows: [
              {
                label: 'Eligibility',
                cells: matches.map((m) => (
                  <EligibilityBadge
                    key={m.candidate.id}
                    status={m.eligibility.status}
                    className="whitespace-normal"
                  />
                )),
              },
              {
                label: 'Match',
                cells: matches.map((m) =>
                  m.score === null ? 'Answer more questions' : `${m.score}%`,
                ),
              },
            ],
          },
        ]
      : []),
    {
      title: 'Programme',
      rows: [
        { label: 'Degree', cells: items.map((p) => p.degreeLevel.name) },
        { label: 'Subject', cells: items.map((p) => p.subjectName) },
        { label: 'Length', cells: items.map((p) => formatDuration(p.durationMonths)) },
        {
          label: 'Taught in',
          cells: items.map((p) => p.teachingLanguages.join(', ') || null),
        },
        {
          label: 'University type',
          cells: items.map((p) => INSTITUTION_TYPE_LABEL[p.university.institutionType]),
        },
      ],
    },
    {
      title: 'Costs',
      rows: [
        {
          label: 'Tuition',
          cells: fees.map((f, i) => {
            if (!f) return null
            const { fee } = f
            const yearly = yearlyFees[i]
            return (
              <>
                <span className="font-semibold">
                  {formatFee(fee.amount, fee.currency, fee.period)}
                </span>
                {yearly != null && (fee.currency !== currency || fee.period !== 'per_year') && (
                  <span className="mt-0.5 block text-ink-secondary">
                    {fee.currency === currency ? '' : 'About '}
                    {money(yearly)} a year
                  </span>
                )}
                <span className="mt-0.5 block text-xs text-ink-secondary">
                  {STUDENT_CATEGORY_LABEL[fee.category]} fee, {fee.year}
                </span>
              </>
            )
          }),
          best: lowest(yearlyFees),
        },
        {
          label: 'Living costs (estimate)',
          cells: living.map((l) => l && `${money(l.min)} to ${money(l.max)} a month`),
          best: lowest(living.map((l) => l && l.min + l.max)),
        },
        {
          label: 'Total per year (estimate)',
          cells: costs.map((c, i) =>
            c ? (
              <span key={items[i]!.id} className="font-semibold">
                {money(c.yearly)}
              </span>
            ) : null,
          ),
          best: lowest(costs.map((c) => c && c.yearly)),
        },
        {
          label: 'Whole programme (estimate)',
          cells: costs.map((c, i) =>
            c ? (
              <span key={items[i]!.id} className="font-semibold">
                {money(c.total)}
              </span>
            ) : null,
          ),
          best: lowest(costs.map((c) => c && c.total)),
        },
        {
          label: 'Work it out',
          cells: items.map((p) => (
            <Link
              key={p.id}
              to={calculatorUrl({ programme: p.slug })}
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
      title: 'Getting in',
      rows: [
        {
          label: 'Entry requirements',
          cells: items.map((p) =>
            p.requirements.length ? (
              <Lines
                key={p.id}
                items={p.requirements.map((r) => {
                  const minimum = describeMinimum(r)
                  const level = r.level && QUALIFICATIONS[r.level]
                  return minimum
                    ? `${level ? `${level}, ` : ''}minimum ${minimum}`
                    : (level ?? r.description)
                })}
              />
            ) : null,
          ),
        },
        {
          label: 'English',
          cells: items.map((p) =>
            p.languages.length ? (
              <Lines
                key={p.id}
                items={p.languages.map((l) =>
                  [
                    LANGUAGE_TEST_LABEL[l.test],
                    l.overall,
                    l.component !== null && `(${l.component} in each part)`,
                  ]
                    .filter(Boolean)
                    .join(' '),
                )}
              />
            ) : null,
          ),
        },
        {
          label: 'Starts in',
          cells: items.map((p) => formatMonthList([...new Set(p.intakes.map((i) => i.month))])),
        },
        {
          label: 'Next deadline',
          cells: items.map((p) => <DeadlineText key={p.id} date={nextDeadline(p, nationality)} />),
        },
        {
          label: 'Scholarships',
          cells: items.map((p) =>
            p.scholarships.length ? (
              <ul key={p.id} className="flex flex-col gap-1.5">
                {p.scholarships.map((s) => (
                  <li key={s.slug}>
                    <Link
                      to={paths.scholarship(s.slug)}
                      className="font-medium text-primary hover:underline"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              'None open on record'
            ),
          ),
        },
      ],
    },
    {
      title: 'Record',
      rows: [
        {
          label: 'Checked',
          cells: items.map((p) => <VerificationBadge key={p.id} verification={p.verification} />),
        },
      ],
    },
  ]

  const used = [
    ...new Set([
      ...fees.map((f) => f?.fee.currency),
      ...items.flatMap((p) => p.living.map((l) => l.currency)),
    ]),
  ].flatMap((from) => (from ? (rateBetween(from, currency, rates) ?? []) : []))

  return (
    <div className="flex flex-col gap-5">
      <ComparisonTable
        caption="Programmes side by side"
        columns={items.map((p) => ({
          key: p.id,
          name: p.title,
          to: paths.programme(p.slug),
          detail: (
            <>
              <Link
                to={paths.university(p.university.slug)}
                className="font-medium text-ink/80 hover:text-primary hover:underline"
              >
                {p.university.name}
              </Link>
              <span className="mt-0.5 flex items-center gap-1.5">
                {[p.cityName, p.country.name].filter(Boolean).join(', ')}
                <Flag iso2={p.country.iso2} className="h-3" />
              </span>
            </>
          ),
          onRemove: () => onRemove(p.slug),
        }))}
        groups={groups}
      />
      {!answers && (
        <p className="text-sm text-ink-secondary">
          Want to see how each one fits you?{' '}
          <Link to={finderUrl('goals')} className="font-semibold text-primary hover:underline">
            Answer a few questions
          </Link>
          , then come back.
        </p>
      )}
      <RateNotes rates={used} />
    </div>
  )
}
