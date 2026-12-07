import { Building2, CalendarClock, Globe2, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { DeadlineText } from '@/components/programmes/ProgrammeCard'
import { SaveButton } from '@/components/data/SaveButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { Badge } from '@/components/ui/badge'
import { DEGREE_LEVELS, PROVIDER_TYPE_LABEL } from '@/constants/catalog'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { ScholarshipSummary } from '@/types/catalog'
import { fundingInWords, fundingLabel } from '@/utils/display'

export function ScholarshipCard({
  scholarship,
  className,
}: {
  scholarship: ScholarshipSummary
  className?: string
}) {
  const s = scholarship
  const amount = fundingLabel(s)
  const words = fundingInWords(s)
  const levels = DEGREE_LEVELS.filter((l) => s.degreeLevels.includes(l.code))

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-3 overflow-hidden rounded-[1.25rem] border border-line bg-white p-4 shadow-soft transition-[transform,box-shadow,border-color] duration-300 focus-within:border-primary/30 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0 sm:p-5',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-1',
          s.fundingType === 'full' ? 'bg-brand-gradient' : 'bg-lavender',
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={s.fundingType === 'full' ? 'brand' : 'soft'}>
            {s.fundingType === 'full' ? 'Fully funded' : 'Partial funding'}
          </Badge>
          <Badge variant="neutral">{PROVIDER_TYPE_LABEL[s.providerType]}</Badge>
        </div>
        <SaveButton
          kind="scholarships"
          id={s.id}
          itemName={s.name}
          className="relative z-10 -mt-1 -mr-1 size-9 shrink-0"
        />
      </div>

      <div>
        <h3 className="text-base leading-snug font-semibold tracking-tight break-words text-ink sm:text-[1.0625rem]">
          <Link
            to={paths.scholarship(s.slug)}
            className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-[1.25rem] focus-visible:after:outline-2 focus-visible:after:outline-primary"
          >
            {s.name}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-secondary">
          <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{s.providerName}</span>
        </p>
      </div>

      <ul className="mt-auto flex flex-col gap-1.5 rounded-xl bg-surface px-3 py-2.5 text-sm">
        <li className="flex items-start gap-2">
          <Wallet className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0">
            {(amount ?? words) ? (
              <span className="font-semibold text-ink">{amount ?? words}</span>
            ) : (
              <span className="text-ink-secondary">The amount varies</span>
            )}
            {amount && s.coversTuition && (
              <span className="text-xs text-ink-secondary"> · covers tuition</span>
            )}
          </span>
        </li>
        <li className="flex items-center gap-2">
          <CalendarClock className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <DeadlineText date={s.applicationDeadline} />
        </li>
        <li className="flex items-center gap-2">
          <Globe2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="text-ink">
            {s.openToAllNationalities ? 'Open to all nationalities' : 'Selected nationalities'}
          </span>
        </li>
      </ul>

      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-secondary">
          {s.country && <Flag iso2={s.country.iso2} className="h-3" />}
          <span className="truncate">
            {[s.country?.name, levels.map((l) => l.name).join(', ')].filter(Boolean).join(' · ')}
          </span>
        </span>
        <VerificationBadge verification={s.verification} className="shrink-0" />
      </div>
    </article>
  )
}
