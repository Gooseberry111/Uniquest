import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { DestinationCard } from '@/components/countries/DestinationCard'
import { Container } from '@/components/layout/Container'
import { FEATURED_DESTINATION_SLUGS, LAUNCH_COUNTRY_BY_SLUG } from '@/constants/catalog'
import { useCountries } from '@/features/discovery/queries'
import { paths } from '@/routes/paths'

export function PopularDestinations() {
  // Counts come from the database; cards still render if it is unavailable.
  const { data: countries } = useCountries()
  const counts = new Map(countries?.map((c) => [c.slug, c.universityCount]))

  return (
    <section aria-labelledby="destinations-heading" className="pt-14 sm:pt-20">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <h2
            id="destinations-heading"
            className="text-section-sm font-bold text-ink sm:text-section"
          >
            Popular Destinations
          </h2>
          <Link
            to={paths.countries}
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-lg text-sm font-semibold text-primary"
          >
            View all countries
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </Container>
      <Container className="max-sm:px-0">
        <ul className="mt-6 scroll-rail flex gap-4 overflow-x-auto px-4 pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5 lg:gap-5">
          {FEATURED_DESTINATION_SLUGS.map((slug) => {
            const country = LAUNCH_COUNTRY_BY_SLUG.get(slug)!
            return (
              <li key={slug} className="w-[72%] shrink-0 sm:w-auto">
                <DestinationCard
                  slug={slug}
                  iso2={country.iso2}
                  name={country.name}
                  universityCount={counts.get(slug)}
                  subtitle="Explore study options"
                />
              </li>
            )
          })}
        </ul>
      </Container>
    </section>
  )
}
