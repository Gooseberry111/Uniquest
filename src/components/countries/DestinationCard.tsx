import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { Flag } from '@/components/media/Flag'
import { ResponsiveImage } from '@/components/media/ResponsiveImage'
import { hasImage } from '@/lib/images'
import { LAUNCH_COUNTRY_BY_SLUG } from '@/constants/catalog'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

/**
 * Country artwork: the destination photograph when one has been added
 * (assets-src/destinations/<slug>.jpg), otherwise a composition built from
 * the country's flag colours. Never a random or mismatched stock photo.
 */
export function DestinationArt({
  slug,
  iso2,
  name,
  sizes,
  className,
  priority = false,
}: {
  slug: string
  iso2: string
  name: string
  sizes: string
  className?: string
  priority?: boolean
}) {
  if (hasImage('destinations', slug)) {
    return (
      <ResponsiveImage
        group="destinations"
        name={slug}
        alt={`${name}`}
        sizes={sizes}
        priority={priority}
        className={cn('block', className)}
        imgClassName="transition-transform duration-700 group-hover:scale-[1.04]"
      />
    )
  }
  const [a = '#5426D9', b = '#7046F5', c] = LAUNCH_COUNTRY_BY_SLUG.get(slug)?.colors ?? []
  return (
    <div
      aria-hidden="true"
      className={cn('relative overflow-hidden bg-lavender-soft', className)}
      style={{
        backgroundImage: `radial-gradient(70% 90% at 0% 0%, ${a}38 0%, transparent 60%), radial-gradient(70% 90% at 100% 100%, ${b}40 0%, transparent 60%)${c ? `, radial-gradient(50% 60% at 100% 0%, ${c}33 0%, transparent 70%)` : ''}`,
      }}
    >
      <div className="absolute inset-0 bg-dot-grid opacity-70" />
      <Flag
        iso2={iso2}
        className="absolute top-1/2 left-1/2 h-auto w-[44%] -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-lg shadow-lift transition-transform duration-700 group-hover:scale-105 group-hover:-rotate-3"
      />
    </div>
  )
}

export interface DestinationCardProps {
  slug: string
  iso2: string
  name: string
  /** Shown only when the database holds real records for this country. */
  universityCount?: number
  subtitle?: string
  className?: string
}

export function DestinationCard({
  slug,
  iso2,
  name,
  universityCount,
  subtitle,
  className,
}: DestinationCardProps) {
  const detail =
    universityCount && universityCount > 0
      ? `${universityCount} ${universityCount === 1 ? 'university' : 'universities'}`
      : subtitle

  return (
    <Link
      to={paths.country(slug)}
      className={cn(
        'group flex flex-col overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <DestinationArt
          slug={slug}
          iso2={iso2}
          name={name}
          sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 75vw"
          className="size-full"
        />
        <span className="absolute top-3 right-3 inline-flex size-8 translate-y-1 items-center justify-center rounded-full bg-white/90 text-primary opacity-0 shadow-soft backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </div>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <Flag iso2={iso2} className="h-5" />
        <div className="min-w-0">
          <p className="truncate text-[0.9375rem] font-semibold text-ink">{name}</p>
          {detail && <p className="truncate text-xs text-ink-secondary">{detail}</p>}
        </div>
      </div>
    </Link>
  )
}
