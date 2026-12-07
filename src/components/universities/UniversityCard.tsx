import { ArrowRight, HandCoins, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { SaveButton } from '@/components/data/SaveButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { Badge } from '@/components/ui/badge'
import { DEGREE_LEVELS, INSTITUTION_TYPE_LABEL, LAUNCH_COUNTRY_BY_SLUG } from '@/constants/catalog'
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

/** A strip in the colours of the university's country, where there is no photo. */
function CountryBand({ slug }: { slug: string }) {
  const [a = '#5426D9', b = '#7046F5', c] = LAUNCH_COUNTRY_BY_SLUG.get(slug)?.colors ?? []
  return (
    <div
      aria-hidden="true"
      className="relative h-16 overflow-hidden bg-lavender-soft sm:h-20"
      style={{
        backgroundImage: `radial-gradient(80% 140% at 0% 0%, ${a}33 0%, transparent 60%), radial-gradient(70% 140% at 100% 100%, ${b}3d 0%, transparent 60%)${c ? `, radial-gradient(50% 120% at 100% 0%, ${c}2e 0%, transparent 70%)` : ''}`,
      }}
    >
      <div className="absolute inset-0 bg-dot-grid opacity-60" />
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
        'group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-300 focus-within:border-primary/30 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      {u.coverImageUrl ? (
        <UniversityCover
          name={u.name}
          coverImageUrl={u.coverImageUrl}
          logoUrl={null}
          className="h-16 sm:h-20"
        />
      ) : (
        <CountryBand slug={u.country.slug} />
      )}
      <div className="absolute top-3 right-3 z-10 flex gap-1.5">
        <CompareButton kind="universities" slug={u.slug} name={u.name} className="size-9" />
        <SaveButton kind="universities" id={u.id} itemName={u.name} className="size-9" />
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
        {/* The mark sits on the edge of the band, like a crest. */}
        <UniversityMark
          name={u.name}
          logoUrl={u.logoUrl}
          className="relative -mt-6 size-12 shadow-soft ring-4 ring-white"
        />
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-semibold tracking-tight text-ink sm:text-[1.0625rem]">
            <Link
              to={paths.university(u.slug)}
              className="line-clamp-2 rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-[1.25rem] focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {u.name}
            </Link>
          </h3>
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-ink-secondary">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {[u.cityName, u.country.name].filter(Boolean).join(', ')}
            </span>
            <Flag iso2={u.country.iso2} className="h-3 shrink-0" />
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral">{INSTITUTION_TYPE_LABEL[u.institutionType]}</Badge>
          {levels.map((l) => (
            <Badge key={l.code} variant="soft">
              {l.name}
            </Badge>
          ))}
          {u.hasScholarships && (
            <Badge variant="brand">
              <HandCoins aria-hidden="true" />
              Scholarships
            </Badge>
          )}
          <VerificationBadge verification={u.verification} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3">
          <dl className="grid min-w-0 grid-cols-2 gap-x-4 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-ink-secondary">Programmes</dt>
              <dd className="mt-0.5 truncate font-semibold text-ink">
                {u.programmeCount > 0 ? u.programmeCount : 'None yet'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-xs text-ink-secondary">Tuition from</dt>
              <dd className="mt-0.5 truncate font-semibold text-ink">
                {u.minAnnualTuitionEur === null ? (
                  <span className="font-normal text-ink-secondary">Not listed</span>
                ) : u.minAnnualTuitionEur === 0 ? (
                  'No fee'
                ) : (
                  <>
                    {formatMoney(u.minAnnualTuitionEur, 'EUR')}
                    <span className="font-normal text-ink-secondary"> / yr</span>
                  </>
                )}
              </dd>
            </div>
          </dl>
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-glow transition-transform group-hover:translate-x-0.5"
          >
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  )
}
