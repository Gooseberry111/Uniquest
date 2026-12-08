import { CalendarClock, Clock3, HandCoins, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { SaveButton } from '@/components/data/SaveButton'
import { FreshnessNote } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { ProgrammeSummary } from '@/types/catalog'
import { describeDeadline, formatDuration, formatFee, formatMonthList } from '@/utils/format'

export function DeadlineText({ date, className }: { date: string | null; className?: string }) {
  const state = describeDeadline(date)
  if (state.kind === 'none')
    return (
      <span className={cn('text-ink-secondary', className)}>No upcoming deadline on record</span>
    )
  return (
    <span
      className={cn(
        state.kind === 'soon' && 'font-semibold text-warning',
        state.kind === 'closed' && 'text-ink-secondary',
        state.kind === 'open' && 'text-ink',
        className,
      )}
    >
      {state.label}
    </span>
  )
}

export function ProgrammeCard({
  programme,
  className,
}: {
  programme: ProgrammeSummary
  className?: string
}) {
  const p = programme
  const facts = [
    formatDuration(p.durationMonths),
    p.teachingLanguages.join(', '),
    p.intakeMonths.length > 0 ? `${formatMonthList(p.intakeMonths)} intake` : null,
  ].filter(Boolean)

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-2.5 rounded-2xl border border-line bg-white p-3.5 shadow-soft transition-[box-shadow,border-color] duration-200 focus-within:border-primary/30 hover:border-primary/25 hover:shadow-lift',
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.6875rem] font-semibold tracking-wide text-primary uppercase">
            {[p.degreeLevel.name, p.subjectName].filter(Boolean).join(' · ')}
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-sm leading-snug font-semibold text-ink">
            <Link
              to={paths.programme(p.slug)}
              className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {p.title}
            </Link>
          </h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-secondary">
            <Flag iso2={p.country.iso2} className="h-2.5 shrink-0" />
            <span className="truncate">
              {[p.university.name, p.cityName ?? p.country.name].filter(Boolean).join(', ')}
            </span>
          </p>
        </div>
        <div className="relative z-10 -mt-1 -mr-1 flex shrink-0">
          <CompareButton kind="programmes" slug={p.slug} name={p.title} className="size-8" />
          <SaveButton kind="programmes" id={p.id} itemName={p.title} className="size-8" />
        </div>
      </div>

      {facts.length > 0 && (
        <p className="flex min-w-0 items-center gap-1 text-xs text-ink-secondary">
          <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{facts.join(' · ')}</span>
        </p>
      )}

      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="inline-flex min-w-0 items-center gap-1">
          <Wallet className="size-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
          {p.tuition ? (
            <span className="truncate font-semibold text-ink">
              {formatFee(p.tuition.amount, p.tuition.currency, p.tuition.billingPeriod)}
              <span className="font-normal text-ink-secondary"> ({p.tuition.academicYear})</span>
            </span>
          ) : (
            <span className="text-ink-secondary">Tuition not on record</span>
          )}
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="size-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
          <DeadlineText date={p.nextDeadline} />
        </span>
      </p>

      <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
        {p.hasScholarships ? (
          <span className="inline-flex items-center gap-0.5 text-[0.6875rem] font-semibold text-primary">
            <HandCoins className="size-3" aria-hidden="true" />
            Funding available
          </span>
        ) : (
          <span />
        )}
        <FreshnessNote verification={p.verification} />
      </div>
    </article>
  )
}
