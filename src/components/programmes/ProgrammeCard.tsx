import { CalendarClock, Clock3, HandCoins, Languages, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { SaveButton } from '@/components/data/SaveButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { Badge } from '@/components/ui/badge'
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
  const duration = formatDuration(p.durationMonths)
  const intakes = formatMonthList(p.intakeMonths)

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-3 rounded-[1.25rem] border border-line bg-white p-4 shadow-soft transition-[transform,box-shadow,border-color] duration-300 focus-within:border-primary/30 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0 sm:p-5',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge variant="brand" className="max-w-full">
            <span className="truncate">{p.degreeLevel.name}</span>
          </Badge>
          {p.subjectName && (
            <Badge variant="neutral" className="max-w-full">
              <span className="truncate">{p.subjectName}</span>
            </Badge>
          )}
        </div>
        <div className="relative z-10 -mt-1 -mr-1 flex shrink-0 gap-1.5">
          <CompareButton kind="programmes" slug={p.slug} name={p.title} className="size-9" />
          <SaveButton kind="programmes" id={p.id} itemName={p.title} className="size-9" />
        </div>
      </div>

      <div>
        <h3 className="text-base leading-snug font-semibold tracking-tight text-ink sm:text-[1.0625rem]">
          <Link
            to={paths.programme(p.slug)}
            className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-[1.25rem] focus-visible:after:outline-2 focus-visible:after:outline-primary"
          >
            {p.title}
          </Link>
        </h3>
        <p className="mt-1 truncate text-sm font-medium text-ink/80">{p.university.name}</p>
        <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-ink-secondary">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {[p.cityName, p.country.name].filter(Boolean).join(', ')}
          </span>
          <Flag iso2={p.country.iso2} className="h-3 shrink-0" />
        </p>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-secondary">
        {duration && (
          <li className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {duration}
          </li>
        )}
        {p.teachingLanguages.length > 0 && (
          <li className="inline-flex items-center gap-1.5">
            <Languages className="size-3.5" aria-hidden="true" />
            {p.teachingLanguages.join(', ')}
          </li>
        )}
        {intakes && (
          <li className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            {intakes} intake
          </li>
        )}
      </ul>

      <div className="mt-auto rounded-xl bg-surface px-3 py-2.5 text-sm">
        <p className="text-xs text-ink-secondary">
          International tuition {p.tuition && `(${p.tuition.academicYear})`}
        </p>
        <p className="mt-0.5 font-semibold text-ink">
          {p.tuition ? (
            formatFee(p.tuition.amount, p.tuition.currency, p.tuition.billingPeriod)
          ) : (
            <span className="font-normal text-ink-secondary">Not on record</span>
          )}
        </p>
        <p className="mt-1 text-xs">
          <DeadlineText date={p.nextDeadline} />
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <VerificationBadge verification={p.verification} />
        {p.hasScholarships && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
            <HandCoins className="size-3.5" aria-hidden="true" />
            Funding available
          </span>
        )}
      </div>
    </article>
  )
}
