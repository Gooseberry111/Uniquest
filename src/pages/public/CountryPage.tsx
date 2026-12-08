import {
  ArrowRight,
  Banknote,
  BookOpen,
  Building2,
  Calculator,
  Coins,
  ExternalLink,
  Globe2,
  HandCoins,
  Home,
  Landmark,
  Languages,
  ShieldAlert,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import { DestinationArt } from '@/components/countries/DestinationCard'
import { LivingCostTable } from '@/components/data/FeeTables'
import {
  Breadcrumbs,
  DetailHeader,
  DetailSection,
  DetailSkeleton,
  FactGrid,
  NotOnRecord,
  Prose,
  SectionNav,
} from '@/components/detail/DetailLayout'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Container } from '@/components/layout/Container'
import { Flag } from '@/components/media/Flag'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { Skeleton } from '@/components/ui/feedback'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { RESOURCE_KIND_LABEL } from '@/constants/catalog'
import {
  parseProgrammeFilters,
  parseScholarshipFilters,
  parseUniversityFilters,
} from '@/features/discovery/filters'
import {
  useCountry,
  useCountryTuitionOverview,
  useProgrammeSearch,
  useScholarshipSearch,
  useUniversitySearch,
} from '@/features/discovery/queries'
import NotFoundPage from '@/pages/NotFoundPage'
import { calculatorUrl, paths } from '@/routes/paths'
import type { CountryDetail, ResourceKind } from '@/types/catalog'
import { formatDate, formatMoney } from '@/utils/format'
import { costsFor } from '@/utils/living'

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'universities', label: 'Universities' },
  { id: 'programmes', label: 'Programmes' },
  { id: 'costs', label: 'Tuition and living costs' },
  { id: 'scholarships', label: 'Scholarships' },
  { id: 'official', label: 'Visas and official guidance' },
] as const

const EMPTY = new URLSearchParams()
const RESOURCE_ORDER: ResourceKind[] = [
  'student_visa',
  'immigration',
  'work_during_studies',
  'post_study',
  'education_portal',
  'other',
]

function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
    >
      {label}
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  )
}

function Universities({ country }: { country: CountryDetail }) {
  const { data, isPending } = useUniversitySearch(
    { ...parseUniversityFilters(EMPTY), countries: [country.slug] },
    6,
  )
  return (
    <DetailSection
      id="universities"
      title="Universities"
      icon={Building2}
      action={
        data && data.total > 0 ? (
          <SeeAll
            to={`${paths.universities}?country=${country.slug}`}
            label={`All ${data.total}`}
          />
        ) : undefined
      }
    >
      {isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : data?.items.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((u) => (
            <li key={u.id}>
              <UniversityCard university={u} />
            </li>
          ))}
        </ul>
      ) : (
        <NotOnRecord>No verified universities in {country.name} are published yet.</NotOnRecord>
      )}
    </DetailSection>
  )
}

function Programmes({ country }: { country: CountryDetail }) {
  const { data, isPending } = useProgrammeSearch(
    { ...parseProgrammeFilters(EMPTY), countries: [country.slug] },
    { pageSize: 6 },
  )
  return (
    <DetailSection
      id="programmes"
      title="Programmes"
      icon={BookOpen}
      action={
        data && data.total > 0 ? (
          <SeeAll to={`${paths.programmes}?country=${country.slug}`} label={`All ${data.total}`} />
        ) : undefined
      }
    >
      {isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : data?.items.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((p) => (
            <li key={p.id}>
              <ProgrammeCard programme={p} />
            </li>
          ))}
        </ul>
      ) : (
        <NotOnRecord>No verified programmes in {country.name} are published yet.</NotOnRecord>
      )}
    </DetailSection>
  )
}

function Costs({ country }: { country: CountryDetail }) {
  const { data: overview } = useCountryTuitionOverview()
  const tuition = overview?.find((o) => o.country.slug === country.slug)
  const national = costsFor(country.livingCosts, null)
  const cities = [...new Set(country.livingCosts.flatMap((c) => c.cityName ?? []))].sort()
  const places = [
    ...(national.length ? [{ name: country.name, costs: national }] : []),
    ...cities.map((name) => ({
      name,
      costs: costsFor(
        country.livingCosts.filter((c) => c.cityName === name),
        name,
      ),
    })),
  ]
  return (
    <DetailSection id="costs" title="Tuition and living costs" icon={Coins}>
      <h3 className="mb-3 font-semibold text-ink">Tuition for international students</h3>
      {tuition ? (
        <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-xs text-ink-secondary">Median per year</p>
            <p className="mt-1 text-xl font-bold text-ink">
              {formatMoney(tuition.medianAnnualTuitionEur, 'EUR')}
            </p>
          </div>
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-xs text-ink-secondary">Lowest per year</p>
            <p className="mt-1 text-xl font-bold text-ink">
              {formatMoney(tuition.minAnnualTuitionEur, 'EUR')}
            </p>
          </div>
          <p className="self-center text-xs leading-relaxed text-ink-secondary">
            Based on {tuition.sampleSize} verified programme fees on Uniquest, annualised and
            converted to euros as an indication.
          </p>
        </div>
      ) : (
        <div className="mb-8">
          <NotOnRecord>
            Not enough verified fees are on record yet to summarise tuition in {country.name}.
          </NotOnRecord>
        </div>
      )}
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-ink">
        <Home className="size-4 text-primary" aria-hidden="true" />
        Estimated living costs
      </h3>
      {places.length ? (
        <div className="flex flex-col gap-8">
          {places.map((p) => (
            <div key={p.name}>
              <h4 className="mb-3 text-sm font-semibold text-ink-secondary">{p.name}</h4>
              <LivingCostTable
                costs={p.costs}
                caption={`Estimated monthly living costs in ${p.name}`}
              />
            </div>
          ))}
        </div>
      ) : (
        <NotOnRecord>
          Sourced living cost estimates for {country.name} are not on record yet.
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

function Scholarships({ country }: { country: CountryDetail }) {
  const { data, isPending } = useScholarshipSearch(
    { ...parseScholarshipFilters(EMPTY), countries: [country.slug], openOnly: true },
    4,
  )
  return (
    <DetailSection
      id="scholarships"
      title="Scholarships"
      icon={HandCoins}
      action={
        data && data.total > 0 ? (
          <SeeAll to={`${paths.scholarships}?country=${country.slug}`} label="See all" />
        ) : undefined
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : data?.items.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((s) => (
            <li key={s.id}>
              <ScholarshipCard scholarship={s} />
            </li>
          ))}
        </ul>
      ) : (
        <NotOnRecord>
          No open, verified scholarships for {country.name} are on record yet.
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

function OfficialGuidance({ country }: { country: CountryDetail }) {
  const grouped = RESOURCE_ORDER.map((kind) => ({
    kind,
    items: country.resources.filter((r) => r.kind === kind),
  })).filter((g) => g.items.length)
  return (
    <DetailSection id="official" title="Visas and official guidance" icon={Landmark}>
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/20 bg-warning-soft px-4 py-4 text-sm leading-relaxed text-warning">
        <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p>
          Immigration rules are set by the government of {country.name} and can change at any time.
          Uniquest links to official sources only and does not give immigration advice. Nothing here
          guarantees a visa, work rights or residency.
        </p>
      </div>
      {grouped.length ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {grouped.map(({ kind, items }) => (
            <div key={kind}>
              <h3 className="mb-3 font-semibold text-ink">{RESOURCE_KIND_LABEL[kind]}</h3>
              <ul className="flex flex-col gap-2">
                {items.map((r) => (
                  <li key={r.id}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-primary/30 hover:bg-lavender-soft"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-ink group-hover:text-primary">
                          {r.title}
                        </span>
                        {r.description && (
                          <span className="mt-0.5 block text-xs text-ink-secondary">
                            {r.description}
                          </span>
                        )}
                        <span className="mt-1.5 block text-xs text-ink-secondary">
                          Last checked {formatDate(r.lastCheckedAt)}
                        </span>
                      </span>
                      <ExternalLink
                        className="mt-0.5 size-4 shrink-0 text-ink-secondary group-hover:text-primary"
                        aria-hidden="true"
                      />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <NotOnRecord>
          Official visa and immigration links for {country.name} are being checked and will appear
          here with the date they were last verified.
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

export default function CountryPage() {
  const { slug = '' } = useParams()
  const { data: c, isPending, error, refetch } = useCountry(slug)

  if (isPending) return <DetailSkeleton />
  if (error)
    return (
      <Container className="py-16">
        <DataErrorState error={error} onRetry={() => void refetch()} />
      </Container>
    )
  if (!c) return <NotFoundPage />

  return (
    <>
      <title>{`Study in ${c.name} | Uniquest`}</title>
      <DetailHeader>
        <Breadcrumbs items={[{ label: 'Countries', to: paths.countries }, { label: c.name }]} />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_26rem] lg:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Globe2 className="size-4" aria-hidden="true" />
              {c.region}
            </p>
            <h1 className="mt-2 flex items-center gap-4 text-[2.25rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
              Study in {c.name}
              <Flag iso2={c.iso2} label={`Flag of ${c.name}`} className="h-8 sm:h-10" />
            </h1>
            {c.summary && (
              <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink/75">{c.summary}</p>
            )}
            <FactGrid
              className="mt-6 lg:grid-cols-2"
              facts={[
                {
                  label: 'Languages',
                  icon: Languages,
                  value: c.officialLanguages.join(', '),
                },
                { label: 'Currency', icon: Banknote, value: c.currencyCode },
              ]}
            />
            <div className="mt-5">
              <Link
                to={calculatorUrl({ country: c.slug })}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary"
              >
                <Calculator className="size-4" aria-hidden="true" />
                Work out the cost
              </Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-[1.75rem] shadow-lift ring-4 ring-white">
            <DestinationArt
              slug={c.slug}
              iso2={c.iso2}
              name={c.name}
              sizes="(min-width: 1024px) 26rem, 100vw"
              priority
              className="aspect-[4/3]"
            />
          </div>
        </div>
        {c.imageCredit && (
          <p className="mt-2 text-right text-xs text-ink-secondary">Photo: {c.imageCredit}</p>
        )}
      </DetailHeader>

      <Container className="flex flex-col gap-6 pt-6 pb-16 sm:pb-24">
        <SectionNav sections={SECTIONS} />
        <DetailSection id="overview" title={`Studying in ${c.name}`} icon={Globe2}>
          {c.overview ? (
            <Prose text={c.overview} />
          ) : (
            <NotOnRecord>A sourced overview of studying in {c.name} is being prepared.</NotOnRecord>
          )}
          <p className="mt-4 text-xs text-ink-secondary">
            General guidance only. For official rules, see the visa and official guidance section
            below.
          </p>
        </DetailSection>
        <Universities country={c} />
        <Programmes country={c} />
        <Costs country={c} />
        <Scholarships country={c} />
        <OfficialGuidance country={c} />
      </Container>
    </>
  )
}
