import { CalendarClock, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { DeadlineText } from '@/components/programmes/ProgrammeCard'
import { SaveButton } from '@/components/data/SaveButton'
import { FreshnessNote } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { DEGREE_LEVELS } from '@/constants/catalog'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { ScholarshipSummary } from '@/types/catalog'
import { fundingInWords, fundingLabel } from '@/utils/display'

/**
 * A compact scholarship card: name, provider, funding, deadline, where and for
 * which degrees, in four short lines. Everything else is on the scholarship's page.
 */
export function ScholarshipCard({
  scholarship,
  className,
}: {
  scholarship: ScholarshipSummary
  className?: string
}) {
  const s = scholarship
  const full = s.fundingType === 'full'
  // Never an invented amount: the published figure, its description, or the funding type.
  const funding =
    fundingLabel(s) ?? fundingInWords(s) ?? (full ? 'Fully funded' : 'Partial funding')
  const levels = DEGREE_LEVELS.filter((l) => s.degreeLevels.includes(l.code))
    .map((l) => l.name)
    .join(', ')

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-3.5 shadow-soft transition-[box-shadow,border-color] duration-200 focus-within:border-primary/30 hover:border-primary/25 hover:shadow-lift',
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-ink">
            <Link
              to={paths.scholarship(s.slug)}
              className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {s.name}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-xs text-ink-secondary">{s.providerName}</p>
        </div>
        <SaveButton
          kind="scholarships"
          id={s.id}
          itemName={s.name}
          className="relative z-10 -mt-1 -mr-1 size-8 shrink-0"
        />
      </div>

      <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span
          className={cn(
            'inline-flex min-w-0 items-center gap-1 font-semibold',
            full ? 'text-primary' : 'text-ink',
          )}
        >
          <Wallet className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{funding}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="size-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
          <DeadlineText date={s.applicationDeadline} />
        </span>
      </p>

      <div className="flex items-center gap-1.5 border-t border-line pt-2 text-[0.6875rem] text-ink-secondary">
        {s.country && <Flag iso2={s.country.iso2} className="h-2.5" />}
        <span className="min-w-0 flex-1 truncate">
          {[s.country?.name, levels].filter(Boolean).join(' · ')}
        </span>
        <FreshnessNote verification={s.verification} />
      </div>
    </article>
  )
}
