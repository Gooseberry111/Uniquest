import { ArrowRight, ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { SectionHeading } from '@/components/layout/SectionHeading'
import { Flag } from '@/components/media/Flag'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { POPULAR_SUBJECTS } from '@/constants/catalog'
import {
  parseProgrammeFilters,
  parseScholarshipFilters,
  parseUniversityFilters,
  withParams,
} from '@/features/discovery/filters'
import {
  useCountryTuitionOverview,
  useProgrammeSearch,
  useScholarshipSearch,
  useUniversitySearch,
} from '@/features/discovery/queries'
import { paths } from '@/routes/paths'
import { formatMoney } from '@/utils/format'

const EMPTY = new URLSearchParams()

function ViewAll({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-primary"
    >
      {children}
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  )
}

/**
 * Homepage sections driven by real catalogue records. Each one renders
 * nothing until the database holds published records for it, so the page
 * never shows placeholders dressed up as data.
 */
export function FeaturedUniversities() {
  const { data } = useUniversitySearch(parseUniversityFilters(EMPTY), 4)
  if (!data?.items.length) return null
  return (
    <section aria-labelledby="featured-universities" className="pt-16 sm:pt-24">
      <Container>
        <SectionHeading
          title={<span id="featured-universities">Featured universities</span>}
          action={<ViewAll to={paths.universities}>All universities</ViewAll>}
        />
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.items.map((u) => (
            <li key={u.id}>
              <UniversityCard university={u} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

export function PopularProgrammes() {
  const { data } = useProgrammeSearch(parseProgrammeFilters(EMPTY), { pageSize: 3 })
  return (
    <section aria-labelledby="popular-programmes" className="pt-16 sm:pt-24">
      <Container>
        <SectionHeading
          title={<span id="popular-programmes">Popular programmes</span>}
          description="Jump straight into the subjects students search for most."
          action={<ViewAll to={paths.programmes}>All programmes</ViewAll>}
        />
        <ul className="mt-8 flex flex-wrap gap-2.5">
          {POPULAR_SUBJECTS.map((s) => (
            <li key={s.slug}>
              <Link
                to={`${paths.programmes}?${withParams(EMPTY, { subject: s.slug }).toString()}`}
                className="group inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink shadow-soft transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary"
              >
                {s.name}
                <ArrowUpRight
                  className="size-4 text-ink-muted transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
        {data && data.items.length > 0 && (
          <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((p) => (
              <li key={p.id}>
                <ProgrammeCard programme={p} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  )
}

export function AffordableDestinations() {
  const { data } = useCountryTuitionOverview()
  if (!data?.length) return null
  return (
    <section aria-labelledby="affordable-heading" className="pt-16 sm:pt-24">
      <Container>
        <SectionHeading
          title={<span id="affordable-heading">Affordable study destinations</span>}
          description="Typical annual tuition for international students, calculated from verified fees on Uniquest and converted to euros as an indication."
        />
        <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.slice(0, 4).map((c) => (
            <li key={c.country.slug}>
              <Link
                to={paths.country(c.country.slug)}
                className="group flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-3.5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
                  <Flag iso2={c.country.iso2} className="h-3.5 shrink-0" />
                  <span className="truncate">{c.country.name}</span>
                </span>
                <span>
                  <span className="block text-xs text-ink-secondary">Median per year</span>
                  <span className="text-lg font-bold tracking-tight text-ink">
                    {formatMoney(c.medianAnnualTuitionEur, 'EUR')}
                  </span>
                </span>
                <span className="mt-auto text-[0.6875rem] text-ink-secondary">
                  Based on {c.sampleSize} verified programme fees
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

export function FeaturedScholarships() {
  const filters = { ...parseScholarshipFilters(EMPTY), openOnly: true }
  const { data } = useScholarshipSearch(filters, 3)
  if (!data?.items.length) return null
  return (
    <section aria-labelledby="featured-scholarships" className="pt-16 sm:pt-24">
      <Container>
        <SectionHeading
          title={<span id="featured-scholarships">Scholarships open now</span>}
          action={<ViewAll to={paths.scholarships}>All scholarships</ViewAll>}
        />
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((s) => (
            <li key={s.id}>
              <ScholarshipCard scholarship={s} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
