import { HandCoins } from 'lucide-react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { SaveButton } from '@/components/data/SaveButton'
import { FreshnessNote } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { DEGREE_LEVELS, institutionTypeLabel } from '@/constants/catalog'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { UniversitySummary } from '@/types/catalog'
import { initials } from '@/utils/display'
import { formatMoney } from '@/utils/format'

/** Cover image if the university has one on record, otherwise a branded monogram panel. */
export function UniversityCover({
  name,
  coverImageUrl,
  logoUrl,
  className,
}: {
  name: string
  coverImageUrl: string | null
  logoUrl: string | null
  className?: string
}) {
  return (
    <div className={cn('relative overflow-hidden bg-lavender-soft', className)}>
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(80%_100%_at_0%_0%,rgb(112_70_245/0.22),transparent_60%),radial-gradient(70%_90%_at_100%_100%,rgb(50_17_140/0.18),transparent_60%)]"
        >
          <div className="absolute inset-0 bg-dot-grid opacity-60" />
          <span className="absolute right-4 bottom-1 text-[3.75rem] leading-none font-black tracking-[-0.06em] text-primary/12 select-none">
            {initials(name)}
          </span>
        </div>
      )}
      {logoUrl && (
        <span className="absolute bottom-3 left-3 inline-flex size-12 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-soft">
          <img src={logoUrl} alt="" loading="lazy" className="size-full object-contain" />
        </span>
      )}
    </div>
  )
}

/** The university's logo, or its initials when there is none. */
export function UniversityMark({
  name,
  logoUrl,
  className,
}: {
  name: string
  logoUrl: string | null
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl',
        logoUrl
          ? 'bg-white p-1.5 ring-1 ring-line'
          : 'bg-[linear-gradient(135deg,#efeaff,#ddd2ff)] text-[0.8125rem] font-extrabold tracking-tight text-primary-deep',
        className,
      )}
    >
      {logoUrl ? (
        <img src={logoUrl} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        initials(name).slice(0, 3) || name.slice(0, 2).toUpperCase()
      )}
    </span>
  )
}

export function UniversityCard({
  university,
  className,
}: {
  university: UniversitySummary
  className?: string
}) {
  const u = university
  const levels = DEGREE_LEVELS.filter((l) => u.degreeLevels.includes(l.code))
    .map((l) => l.name)
    .join(', ')

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col gap-2.5 rounded-2xl border border-line bg-white p-3.5 shadow-soft transition-[box-shadow,border-color] duration-200 focus-within:border-primary/30 hover:border-primary/25 hover:shadow-lift',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <UniversityMark name={u.name} logoUrl={u.logoUrl} className="size-10 rounded-lg p-1" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm leading-snug font-semibold text-ink">
            <Link
              to={paths.university(u.slug)}
              className="line-clamp-2 outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {u.name}
            </Link>
          </h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-secondary">
            <Flag iso2={u.country.iso2} className="h-2.5 shrink-0" />
            <span className="truncate">
              {[u.cityName, u.country.name].filter(Boolean).join(', ')}
            </span>
          </p>
        </div>
        <div className="relative z-10 -mt-1 -mr-1 flex shrink-0">
          <CompareButton kind="universities" slug={u.slug} name={u.name} className="size-8" />
          <SaveButton kind="universities" id={u.id} itemName={u.name} className="size-8" />
        </div>
      </div>

      <p className="flex min-w-0 items-center gap-1.5 text-xs text-ink-secondary">
        <span className="truncate">
          {[u.institutionType && institutionTypeLabel(u.institutionType), levels]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {u.hasScholarships && (
          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-primary">
            <HandCoins className="size-3.5" aria-hidden="true" />
            Scholarships
          </span>
        )}
      </p>

      <div className="mt-auto flex items-center gap-3 border-t border-line pt-2 text-xs">
        <p className="flex min-w-0 flex-1 items-center gap-x-2.5 text-ink-secondary">
          <span className="shrink-0">
            {u.programmeCount > 0 ? (
              <>
                <span className="font-semibold text-ink">{u.programmeCount}</span>{' '}
                {u.programmeCount === 1 ? 'programme' : 'programmes'}
              </>
            ) : (
              'No programmes yet'
            )}
          </span>
          <span className="min-w-0 truncate">
            {u.minAnnualTuitionEur === null ? (
              <>
                Tuition <span>Not listed</span>
              </>
            ) : u.minAnnualTuitionEur === 0 ? (
              'No tuition fee'
            ) : (
              <>
                from{' '}
                <span className="font-semibold text-ink">
                  {formatMoney(u.minAnnualTuitionEur, 'EUR')}
                </span>{' '}
                / yr
              </>
            )}
          </span>
        </p>
        <FreshnessNote verification={u.verification} />
      </div>
    </article>
  )
}
