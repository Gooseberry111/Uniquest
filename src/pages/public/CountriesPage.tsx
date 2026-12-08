import { Banknote, Languages } from 'lucide-react'
import { Link } from 'react-router'
import { DestinationArt } from '@/components/countries/DestinationCard'
import { Container } from '@/components/layout/Container'
import { Flag } from '@/components/media/Flag'
import {
  COUNTRIES_BY_REGION,
  LAUNCH_COUNTRIES,
  REGIONS,
  regionSlug,
  type LaunchCountry,
} from '@/constants/catalog'
import { useCountries } from '@/features/discovery/queries'
import { paths } from '@/routes/paths'
import type { CountrySummary } from '@/types/catalog'
import { pluralize } from '@/utils/format'

/** "English, French" or "Afrikaans, English, isiNdebele +9 more". */
function languageSummary(languages: readonly string[]): string {
  if (languages.length <= 3) return languages.join(', ')
  return `${languages.slice(0, 3).join(', ')} +${languages.length - 3} more`
}

function CountryCard({
  launch,
  country,
  priority,
}: {
  launch: LaunchCountry
  country: CountrySummary | undefined
  priority: boolean
}) {
  const counts = country
    ? [
        country.universityCount > 0 &&
          pluralize(country.universityCount, 'university', 'universities'),
        country.programmeCount > 0 && pluralize(country.programmeCount, 'programme'),
        country.scholarshipCount > 0 && pluralize(country.scholarshipCount, 'scholarship'),
      ].filter(Boolean)
    : []

  return (
    <Link
      to={paths.country(launch.slug)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0"
    >
      <DestinationArt
        slug={launch.slug}
        iso2={launch.iso2}
        name={launch.name}
        sizes="(min-width: 1280px) 18vw, (min-width: 640px) 32vw, 50vw"
        priority={priority}
        className="aspect-[2/1]"
      />
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
          <Flag iso2={launch.iso2} className="h-3.5 shrink-0" />
          <span className="truncate">{launch.name}</span>
        </h3>
        {country && (
          <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
            <li className="inline-flex min-w-0 items-center gap-1">
              <Languages className="size-3.5 shrink-0" aria-hidden="true" />
              {languageSummary(country.officialLanguages)}
            </li>
            <li className="inline-flex items-center gap-1">
              <Banknote className="size-3.5 shrink-0" aria-hidden="true" />
              {country.currencyCode}
            </li>
          </ul>
        )}
        {counts.length > 0 && (
          <p className="mt-auto pt-1 text-xs font-medium text-ink">{counts.join(' · ')}</p>
        )}
      </div>
    </Link>
  )
}

export default function CountriesPage() {
  // Country facts come from the database; the launch list keeps the page usable if it is unreachable.
  const { data } = useCountries()
  const bySlug = new Map(data?.map((c) => [c.slug, c]))

  return (
    <>
      <title>Study destinations | Uniquest</title>
      <section className="relative isolate -mt-(--header-space) overflow-hidden bg-hero-gradient pt-(--header-space)">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-dot-grid [mask-image:linear-gradient(to_bottom,#000,transparent)] opacity-40"
        />
        <Container className="pt-8 pb-12 sm:pt-12 sm:pb-14">
          <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
            Destinations
          </p>
          <h1 className="mt-2 text-[2.25rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
            Where will you study?
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/75 sm:text-lg">
            {LAUNCH_COUNTRIES.length} countries across {REGIONS.length} regions, each with its
            universities, costs, languages and links to official visa and immigration guidance.
          </p>
          <nav aria-label="Regions" className="mt-7">
            <ul className="flex flex-wrap gap-2">
              {COUNTRIES_BY_REGION.map(({ region, countries }) => (
                <li key={region}>
                  <a
                    href={`#${regionSlug(region)}`}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-white bg-white/80 px-4 text-sm font-semibold text-ink shadow-soft backdrop-blur transition-colors hover:border-primary/30 hover:text-primary"
                  >
                    {region}
                    <span className="rounded-full bg-lavender px-2 py-0.5 text-xs text-primary">
                      {countries.length}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </section>

      <Container className="flex flex-col gap-14 pt-10 pb-16 sm:pb-24">
        {COUNTRIES_BY_REGION.map(({ region, countries }, regionIndex) => (
          <section
            key={region}
            id={regionSlug(region)}
            aria-labelledby={`${regionSlug(region)}-heading`}
            className="scroll-mt-32"
          >
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
              <h2
                id={`${regionSlug(region)}-heading`}
                className="text-section-sm font-bold text-ink"
              >
                {region}
              </h2>
              <Link
                to={`${paths.universities}?region=${regionSlug(region)}`}
                className="shrink-0 text-sm font-semibold text-primary hover:underline"
              >
                Universities in {region}
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {countries.map((launch, i) => (
                <li key={launch.slug}>
                  <CountryCard
                    launch={launch}
                    country={bySlug.get(launch.slug)}
                    priority={regionIndex === 0 && i < 4}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </>
  )
}
