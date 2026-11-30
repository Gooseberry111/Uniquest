import { Banknote, Languages } from 'lucide-react'
import { Link } from 'react-router'
import { DestinationArt } from '@/components/countries/DestinationCard'
import { Container } from '@/components/layout/Container'
import { Flag } from '@/components/media/Flag'
import { LAUNCH_COUNTRIES } from '@/constants/catalog'
import { useCountries } from '@/features/discovery/queries'
import { paths } from '@/routes/paths'
import { pluralize } from '@/utils/format'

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
        <Container className="pt-8 pb-12 sm:pt-12 sm:pb-16">
          <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
            Destinations
          </p>
          <h1 className="mt-2 text-[2.25rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
            Where will you study?
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/75 sm:text-lg">
            {LAUNCH_COUNTRIES.length} European countries, each with its universities, costs,
            languages and links to official visa and immigration guidance.
          </p>
        </Container>
      </section>

      <Container className="pt-8 pb-16 sm:pb-24">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LAUNCH_COUNTRIES.map((launch, index) => {
            const c = bySlug.get(launch.slug)
            return (
              <li key={launch.slug}>
                <Link
                  to={paths.country(launch.slug)}
                  className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0"
                >
                  <DestinationArt
                    slug={launch.slug}
                    iso2={launch.iso2}
                    name={launch.name}
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    priority={index < 3}
                    className="aspect-[16/9]"
                  />
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <h2 className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink">
                      <Flag iso2={launch.iso2} className="h-5" />
                      {launch.name}
                    </h2>
                    {c && (
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-secondary">
                        <li className="inline-flex items-center gap-1.5">
                          <Languages className="size-3.5" aria-hidden="true" />
                          {c.officialLanguages.join(', ')}
                        </li>
                        <li className="inline-flex items-center gap-1.5">
                          <Banknote className="size-3.5" aria-hidden="true" />
                          {c.currencyCode}
                        </li>
                      </ul>
                    )}
                    {c && (c.universityCount > 0 || c.scholarshipCount > 0) && (
                      <p className="mt-auto text-sm font-medium text-ink">
                        {[
                          c.universityCount > 0 &&
                            pluralize(c.universityCount, 'university', 'universities'),
                          c.programmeCount > 0 && pluralize(c.programmeCount, 'programme'),
                          c.scholarshipCount > 0 && pluralize(c.scholarshipCount, 'scholarship'),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </Container>
    </>
  )
}
