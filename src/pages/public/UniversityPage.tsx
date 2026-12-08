import {
  BookOpen,
  Building2,
  Calculator,
  ClipboardCheck,
  Coins,
  Globe2,
  HandCoins,
  HeartHandshake,
  Home,
  Info,
  MapPin,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import { DestinationArt } from '@/components/countries/DestinationCard'
import { CompareButton } from '@/components/comparison/CompareButton'
import { LivingCostTable, TuitionTable } from '@/components/data/FeeTables'
import { SaveButton } from '@/components/data/SaveButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import {
  Breadcrumbs,
  DetailHeader,
  DetailSection,
  DetailSkeleton,
  ExternalButton,
  FactGrid,
  NotOnRecord,
  Prose,
  SectionNav,
  SourceNote,
} from '@/components/detail/DetailLayout'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Container } from '@/components/layout/Container'
import { Flag } from '@/components/media/Flag'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/feedback'
import { UniversityCover } from '@/components/universities/UniversityCard'
import { institutionTypeLabel } from '@/constants/catalog'
import { parseProgrammeFilters, parseScholarshipFilters } from '@/features/discovery/filters'
import {
  useCountry,
  useProgrammeSearch,
  useScholarshipSearch,
  useUniversity,
  useUniversityFees,
} from '@/features/discovery/queries'
import NotFoundPage from '@/pages/NotFoundPage'
import { calculatorUrl, paths } from '@/routes/paths'
import type { UniversityDetail } from '@/types/catalog'
import { costsFor } from '@/utils/living'

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'programmes', label: 'Programmes' },
  { id: 'tuition', label: 'Tuition and fees' },
  { id: 'admissions', label: 'Admission requirements' },
  { id: 'scholarships', label: 'Scholarships' },
  { id: 'living-costs', label: 'Living costs' },
  { id: 'international', label: 'International students' },
  { id: 'services', label: 'Student services' },
] as const

const EMPTY = new URLSearchParams()

function Programmes({ university }: { university: UniversityDetail }) {
  const { data, isPending } = useProgrammeSearch(parseProgrammeFilters(EMPTY), {
    universities: [university.slug],
    pageSize: 50,
  })
  return (
    <DetailSection
      id="programmes"
      title="Programmes"
      icon={BookOpen}
      action={
        data && data.total > 0 ? (
          <Badge variant="neutral" size="md">
            {data.total} listed
          </Badge>
        ) : undefined
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : data?.items.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((p) => (
            <li key={p.id}>
              <ProgrammeCard programme={p} />
            </li>
          ))}
        </ul>
      ) : (
        <NotOnRecord>No verified programmes are published for this university yet.</NotOnRecord>
      )}
    </DetailSection>
  )
}

function Tuition({ university }: { university: UniversityDetail }) {
  const { data, isPending } = useUniversityFees(university.id)
  return (
    <DetailSection id="tuition" title="Tuition and fees" icon={Coins}>
      <p className="mb-5 max-w-3xl text-sm leading-relaxed text-ink-secondary">
        Fees differ between programmes and student categories, so they are listed per programme
        exactly as published, in their original currency.
      </p>
      {isPending ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : data?.length ? (
        <div className="flex flex-col gap-8">
          {data.map((p) => (
            <div key={p.programmeSlug}>
              <h3 className="mb-3 text-base font-semibold text-ink">
                <Link to={paths.programme(p.programmeSlug)} className="hover:text-primary">
                  {p.programmeTitle}
                </Link>
                <span className="ml-2 text-sm font-normal text-ink-secondary">
                  {p.degreeLevelName}
                </span>
              </h3>
              <TuitionTable fees={p.fees} caption={`Tuition for ${p.programmeTitle}`} />
            </div>
          ))}
        </div>
      ) : (
        <NotOnRecord>No verified tuition fees are on record for this university yet.</NotOnRecord>
      )}
    </DetailSection>
  )
}

function Scholarships({ university }: { university: UniversityDetail }) {
  const { data, isPending } = useScholarshipSearch(
    { ...parseScholarshipFilters(EMPTY), universities: [university.slug] },
    12,
  )
  return (
    <DetailSection id="scholarships" title="Scholarships" icon={HandCoins}>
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
          No verified scholarships from this university are on record yet. You can also{' '}
          <Link
            to={`${paths.scholarships}?country=${university.country.slug}`}
            className="font-semibold text-primary hover:underline"
          >
            browse scholarships for {university.country.name}
          </Link>
          .
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

function LivingCosts({ university }: { university: UniversityDetail }) {
  const { data, isPending } = useCountry(university.country.slug)
  const shown = costsFor(data?.livingCosts ?? [], university.city?.name ?? null)
  return (
    <DetailSection id="living-costs" title="Living costs" icon={Home}>
      {isPending ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : shown.length ? (
        <LivingCostTable costs={shown} caption={`Estimated living costs near ${university.name}`} />
      ) : (
        <NotOnRecord>
          Sourced living cost estimates for {university.city?.name ?? university.country.name} are
          not on record yet.
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

export default function UniversityPage() {
  const { slug = '' } = useParams()
  const { data: u, isPending, error, refetch } = useUniversity(slug)

  if (isPending) return <DetailSkeleton />
  if (error)
    return (
      <Container className="py-16">
        <DataErrorState error={error} onRetry={() => void refetch()} />
      </Container>
    )
  if (!u) return <NotFoundPage />

  const location = [u.city?.name, u.country.name].filter(Boolean).join(', ')

  return (
    <>
      <title>{`${u.name} | Uniquest`}</title>
      <DetailHeader>
        <Breadcrumbs
          items={[
            { label: 'Universities', to: paths.universities },
            { label: u.country.name, to: `${paths.universities}?country=${u.country.slug}` },
            { label: u.name },
          ]}
        />
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_22rem] lg:items-end">
          <div className="flex items-start gap-5">
            {u.logoUrl && (
              <span className="hidden size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-soft sm:inline-flex">
                <img src={u.logoUrl} alt={`${u.name} logo`} className="size-full object-contain" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {u.institutionType && (
                  <Badge variant="soft" size="md">
                    {institutionTypeLabel(u.institutionType)} institution
                  </Badge>
                )}
                <VerificationBadge verification={u.verification} />
              </div>
              <h1 className="mt-3 text-[2rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-ink sm:text-[2.75rem]">
                {u.name}
              </h1>
              <p className="mt-3 flex items-center gap-2 text-base text-ink-secondary">
                <MapPin className="size-4" aria-hidden="true" />
                {location}
                <Flag iso2={u.country.iso2} className="h-3.5" />
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {u.websiteUrl && (
                  <ExternalButton href={u.websiteUrl}>Official website</ExternalButton>
                )}
                <SaveButton kind="universities" id={u.id} itemName={u.name} variant="full" />
                <CompareButton kind="universities" slug={u.slug} name={u.name} variant="full" />
                <Link
                  to={calculatorUrl({ university: u.slug })}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary"
                >
                  <Calculator className="size-4" aria-hidden="true" />
                  Work out the cost
                </Link>
              </div>
            </div>
          </div>
          <div className="hidden overflow-hidden rounded-[1.5rem] shadow-lift ring-4 ring-white lg:block">
            {u.coverImageUrl ? (
              <UniversityCover
                name={u.name}
                coverImageUrl={u.coverImageUrl}
                logoUrl={null}
                className="aspect-[16/10]"
              />
            ) : (
              <DestinationArt
                slug={u.country.slug}
                iso2={u.country.iso2}
                name={u.country.name}
                sizes="22rem"
                className="aspect-[16/10]"
              />
            )}
          </div>
        </div>
      </DetailHeader>

      <Container className="flex flex-col gap-6 pt-6 pb-16 sm:pb-24">
        <SectionNav sections={SECTIONS} />

        <DetailSection id="overview" title="Overview" icon={Building2}>
          <FactGrid
            className="mb-6"
            facts={[
              { label: 'Type', value: institutionTypeLabel(u.institutionType) },
              { label: 'Location', value: location },
              { label: 'Founded', value: u.foundedYear ?? 'Not on record' },
              {
                label: 'International students',
                value:
                  u.acceptsInternational === null
                    ? 'Not on record'
                    : u.acceptsInternational
                      ? 'Accepted'
                      : 'Not accepted',
              },
            ]}
          />
          {u.description ? (
            <Prose text={u.description} />
          ) : (
            <NotOnRecord>A verified description is not on record yet.</NotOnRecord>
          )}
          {u.campusInfo && (
            <div className="mt-6">
              <h3 className="mb-2 font-semibold text-ink">Campus</h3>
              <Prose text={u.campusInfo} />
            </div>
          )}
          <div className="mt-6">
            <SourceNote source={u.source} lastVerifiedAt={u.verification.lastVerifiedAt} />
          </div>
        </DetailSection>

        <Programmes university={u} />
        <Tuition university={u} />

        <DetailSection id="admissions" title="Admission requirements" icon={ClipboardCheck}>
          <p className="max-w-3xl text-[0.9375rem] leading-relaxed text-ink/85">
            Entry requirements, English language scores, required documents, application fees and
            deadlines are set for each programme. Open a programme above to see its verified
            requirements.
          </p>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-info-soft px-4 py-3 text-sm text-info">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Requirements can change between intakes. Always confirm them on the university’s
            official programme page before applying.
          </p>
        </DetailSection>

        <Scholarships university={u} />
        <LivingCosts university={u} />

        <DetailSection id="international" title="International students" icon={Globe2}>
          {u.internationalInfo ? (
            <Prose text={u.internationalInfo} />
          ) : (
            <NotOnRecord>
              Verified information for international students is not on record yet.
            </NotOnRecord>
          )}
          <p className="mt-5 text-sm text-ink-secondary">
            Visa and immigration guidance for {u.country.name} is on the{' '}
            <Link
              to={paths.country(u.country.slug)}
              className="font-semibold text-primary hover:underline"
            >
              {u.country.name} country guide
            </Link>
            , linked to official government sources.
          </p>
        </DetailSection>

        <DetailSection id="services" title="Student services" icon={HeartHandshake}>
          {u.studentServices ? (
            <Prose text={u.studentServices} />
          ) : (
            <NotOnRecord>Verified student services information is not on record yet.</NotOnRecord>
          )}
        </DetailSection>
      </Container>
    </>
  )
}
