import { ArrowRight, GraduationCap, HandCoins, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { SaveButton } from '@/components/data/SaveButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { Badge } from '@/components/ui/badge'
import { DEGREE_LEVELS, INSTITUTION_TYPE_LABEL } from '@/constants/catalog'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { UniversitySummary } from '@/types/catalog'
import { initials } from '@/utils/display'
import { formatMoney, pluralize } from '@/utils/format'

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

export function UniversityCard({
  university,
  className,
}: {
  university: UniversitySummary
  className?: string
}) {
  const u = university
  const levels = DEGREE_LEVELS.filter((l) => u.degreeLevels.includes(l.code))

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-300 focus-within:border-primary/30 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <UniversityCover
        name={u.name}
        coverImageUrl={u.coverImageUrl}
        logoUrl={u.logoUrl}
        className="aspect-[16/8]"
      />
      <div className="absolute top-3 right-3 z-10 flex gap-2">
        <CompareButton kind="universities" slug={u.slug} name={u.name} />
        <SaveButton kind="universities" id={u.id} itemName={u.name} />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral">{INSTITUTION_TYPE_LABEL[u.institutionType]}</Badge>
          {u.hasScholarships && (
            <Badge variant="brand">
              <HandCoins aria-hidden="true" />
              Scholarships
            </Badge>
          )}
        </div>

        <div>
          <h3 className="text-[1.0625rem] leading-snug font-semibold tracking-tight text-ink">
            <Link
              to={paths.university(u.slug)}
              className="rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-[1.25rem] focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {u.name}
            </Link>
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-secondary">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {[u.cityName, u.country.name].filter(Boolean).join(', ')}
            </span>
            <Flag iso2={u.country.iso2} className="ml-0.5 h-3" />
          </p>
        </div>

        <dl className="mt-auto grid grid-cols-2 gap-3 rounded-xl bg-surface p-3 text-sm">
          <div>
            <dt className="text-xs text-ink-secondary">Programmes</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {u.programmeCount > 0 ? pluralize(u.programmeCount, 'programme') : 'None listed yet'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">International tuition</dt>
            <dd className="mt-0.5 font-semibold whitespace-nowrap text-ink">
              {u.minAnnualTuitionEur === null ? (
                <span className="font-normal text-ink-secondary">Not on record</span>
              ) : u.minAnnualTuitionEur === 0 ? (
                'No tuition fee'
              ) : (
                <>
                  From {formatMoney(u.minAnnualTuitionEur, 'EUR')}
                  <span className="font-normal text-ink-secondary"> / yr</span>
                </>
              )}
            </dd>
          </div>
        </dl>

        {levels.length > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <GraduationCap className="size-3.5" aria-hidden="true" />
            {levels.map((l) => l.name).join(' · ')}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <VerificationBadge verification={u.verification} />
          <span
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
            aria-hidden="true"
          >
            View details
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  )
}
