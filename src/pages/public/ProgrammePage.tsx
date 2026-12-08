import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarClock,
  ClipboardCheck,
  Clock3,
  Coins,
  FileText,
  GraduationCap,
  HandCoins,
  Languages,
  Link2,
  MapPin,
  MessagesSquare,
  Receipt,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { TuitionTable } from '@/components/data/FeeTables'
import { SaveButton } from '@/components/data/SaveButton'
import { TrackButton } from '@/components/workspace/TrackButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import {
  Breadcrumbs,
  DataTable,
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
import { DeadlineText } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/feedback'
import { tableCell, tableHeadCell } from '@/components/ui/variants'
import {
  institutionTypeLabel,
  LANGUAGE_TEST_LABEL,
  STUDENT_CATEGORY_LABEL,
  STUDY_MODE_LABEL,
} from '@/constants/catalog'
import { parseScholarshipFilters } from '@/features/discovery/filters'
import { useProgramme, useScholarshipSearch } from '@/features/discovery/queries'
import NotFoundPage from '@/pages/NotFoundPage'
import { calculatorUrl, paths } from '@/routes/paths'
import type { ProgrammeDetail } from '@/types/catalog'
import {
  describeDeadline,
  formatDate,
  formatDuration,
  formatFee,
  formatMoney,
  monthName,
} from '@/utils/format'

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'tuition', label: 'Tuition' },
  { id: 'entry', label: 'Entry requirements' },
  { id: 'language', label: 'English language' },
  { id: 'documents', label: 'Documents and fees' },
  { id: 'intakes', label: 'Intakes and deadlines' },
  { id: 'scholarships', label: 'Scholarships' },
] as const

function Scholarships({ programme }: { programme: ProgrammeDetail }) {
  const { data, isPending } = useScholarshipSearch(
    {
      ...parseScholarshipFilters(new URLSearchParams()),
      universities: [programme.university.slug],
      levels: [programme.degreeLevel.code],
    },
    6,
  )
  return (
    <DetailSection id="scholarships" title="Scholarship opportunities" icon={HandCoins}>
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
          No verified scholarships for this programme are on record yet.{' '}
          <Link
            to={`${paths.scholarships}?country=${programme.university.country.slug}&level=${programme.degreeLevel.code}`}
            className="font-semibold text-primary hover:underline"
          >
            Browse {programme.degreeLevel.name} scholarships in {programme.university.country.name}
          </Link>
        </NotOnRecord>
      )}
    </DetailSection>
  )
}

export default function ProgrammePage() {
  const { slug = '' } = useParams()
  const { data: p, isPending, error, refetch } = useProgramme(slug)

  if (isPending) return <DetailSkeleton />
  if (error)
    return (
      <Container className="py-16">
        <DataErrorState error={error} onRetry={() => void refetch()} />
      </Container>
    )
  if (!p) return <NotFoundPage />

  const international = p.tuitionFees.find((f) => f.studentCategory === 'international')
  const upcoming = p.intakes
    .filter(
      (i) => i.applicationDeadline && describeDeadline(i.applicationDeadline).kind !== 'closed',
    )
    .sort((a, b) => (a.applicationDeadline ?? '').localeCompare(b.applicationDeadline ?? ''))[0]
  const location = [p.university.cityName, p.university.country.name].filter(Boolean).join(', ')
  const applyUrl = p.applicationUrl ?? p.officialUrl

  return (
    <>
      <title>{`${p.title}, ${p.university.name} | Uniquest`}</title>
      <DetailHeader>
        <Breadcrumbs
          items={[
            { label: 'Programmes', to: paths.programmes },
            { label: p.university.name, to: paths.university(p.university.slug) },
            { label: p.title },
          ]}
        />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Badge variant="brand" size="md">
            <GraduationCap aria-hidden="true" />
            {p.degreeLevel.name}
          </Badge>
          {p.subject && (
            <Badge variant="soft" size="md">
              {p.subject.name}
            </Badge>
          )}
          <VerificationBadge verification={p.verification} />
        </div>
        <h1 className="mt-3 max-w-4xl text-[2rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-ink sm:text-[2.75rem]">
          {p.title}
        </h1>
        {p.awardTitle && <p className="mt-2 text-base font-medium text-ink/75">{p.awardTitle}</p>}
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-ink-secondary">
          <Link
            to={paths.university(p.university.slug)}
            className="font-semibold text-ink hover:text-primary"
          >
            {p.university.name}
          </Link>
          <span aria-hidden="true">·</span>
          <MapPin className="size-4" aria-hidden="true" />
          {location}
          <Flag iso2={p.university.country.iso2} className="h-3.5" />
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {applyUrl && (
            <ExternalButton href={applyUrl}>Official application information</ExternalButton>
          )}
          <SaveButton kind="programmes" id={p.id} itemName={p.title} variant="full" />
          <TrackButton programmeId={p.id} slug={p.slug} />
          <CompareButton kind="programmes" slug={p.slug} name={p.title} variant="full" />
          <Link
            to={calculatorUrl({ programme: p.slug })}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary"
          >
            <Calculator className="size-4" aria-hidden="true" />
            Work out the cost
          </Link>
          <Link
            to={paths.university(p.university.slug)}
            className="group inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-lavender-soft"
          >
            View university
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <FactGrid
          className="mt-8"
          facts={[
            {
              label: 'Duration',
              icon: Clock3,
              value: formatDuration(p.durationMonths) ?? 'Not on record',
            },
            {
              label: 'Language',
              icon: Languages,
              value: p.teachingLanguages.join(', ') || 'Not on record',
            },
            {
              label: 'International tuition',
              icon: Coins,
              value: international
                ? formatFee(
                    international.amount,
                    international.currency,
                    international.billingPeriod,
                  )
                : 'Not on record',
            },
            {
              label: 'Next deadline',
              icon: CalendarClock,
              value: <DeadlineText date={upcoming?.applicationDeadline ?? null} />,
            },
          ]}
        />
      </DetailHeader>

      <Container className="flex flex-col gap-6 pt-6 pb-16 sm:pb-24">
        <SectionNav sections={SECTIONS} />

        <DetailSection id="overview" title="Overview" icon={BookOpen}>
          <FactGrid
            className="mb-6"
            facts={[
              { label: 'Study mode', value: STUDY_MODE_LABEL[p.studyMode] },
              {
                label: 'Credits',
                value: p.ectsCredits ? `${p.ectsCredits} ECTS` : 'Not on record',
              },
              { label: 'Institution', value: institutionTypeLabel(p.university.institutionType) },
              { label: 'Country', value: p.university.country.name },
            ]}
          />
          {p.description ? (
            <Prose text={p.description} />
          ) : (
            <NotOnRecord>A verified programme description is not on record yet.</NotOnRecord>
          )}
          <div className="mt-6 flex flex-col gap-1">
            {p.officialUrl && (
              <p className="flex items-center gap-1.5 text-sm">
                <Link2 className="size-4 text-primary" aria-hidden="true" />
                <a
                  href={p.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  Official programme page
                </a>
              </p>
            )}
            <SourceNote source={p.source} lastVerifiedAt={p.verification.lastVerifiedAt} />
          </div>
        </DetailSection>

        <DetailSection id="tuition" title="Tuition and fees" icon={Coins}>
          {p.tuitionFees.length ? (
            <TuitionTable fees={p.tuitionFees} caption={`Tuition for ${p.title}`} />
          ) : (
            <NotOnRecord>
              No verified tuition fees are on record for this programme yet. Check the official
              programme page.
            </NotOnRecord>
          )}
        </DetailSection>

        <DetailSection id="entry" title="Entry requirements" icon={ClipboardCheck}>
          {p.admissionRequirements.length ? (
            <ul className="flex flex-col gap-3">
              {p.admissionRequirements.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-[0.9375rem] leading-relaxed text-ink">{r.description}</p>
                  {(r.requiredQualification || r.minimum) && (
                    <p className="mt-2 flex flex-wrap gap-2 text-xs">
                      {r.requiredQualification && (
                        <Badge variant="neutral">{r.requiredQualification}</Badge>
                      )}
                      {r.minimum && <Badge variant="brand">Minimum {r.minimum}</Badge>}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <NotOnRecord>Verified academic entry requirements are not on record yet.</NotOnRecord>
          )}
        </DetailSection>

        <DetailSection id="language" title="English language requirements" icon={MessagesSquare}>
          {p.languageRequirements.length ? (
            <DataTable caption="Accepted language tests and minimum scores">
              <thead>
                <tr>
                  <th scope="col" className={tableHeadCell}>
                    Test
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Overall minimum
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Each component
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody>
                {p.languageRequirements.map((l) => (
                  <tr key={l.id}>
                    <th scope="row" className={`${tableCell} font-semibold`}>
                      {LANGUAGE_TEST_LABEL[l.test]}
                    </th>
                    <td className={tableCell}>{l.minOverall ?? 'Not specified'}</td>
                    <td className={tableCell}>{l.minComponent ?? 'Not specified'}</td>
                    <td className={`${tableCell} text-ink-secondary`}>{l.notes ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          ) : (
            <NotOnRecord>Verified English language requirements are not on record yet.</NotOnRecord>
          )}
        </DetailSection>

        <DetailSection
          id="documents"
          title="Required documents and application fees"
          icon={FileText}
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-3 font-semibold text-ink">Documents</h3>
              {p.requiredDocuments.length ? (
                <ul className="flex flex-col gap-2">
                  {p.requiredDocuments.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-start gap-2.5 rounded-xl bg-surface px-4 py-3 text-sm"
                    >
                      <FileText
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        <span className="font-medium text-ink">{d.name}</span>
                        {d.notes && (
                          <span className="block text-xs text-ink-secondary">{d.notes}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <NotOnRecord>Not on record yet.</NotOnRecord>
              )}
            </div>
            <div>
              <h3 className="mb-3 font-semibold text-ink">Application fee</h3>
              {p.applicationFees.length ? (
                <ul className="flex flex-col gap-2">
                  {p.applicationFees.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-start gap-2.5 rounded-xl bg-surface px-4 py-3 text-sm"
                    >
                      <Receipt className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-ink">
                          {f.amount === 0
                            ? 'No application fee'
                            : formatMoney(f.amount, f.currency)}
                        </span>
                        {f.appliesTo && (
                          <span className="text-ink-secondary">
                            {' '}
                            · {STUDENT_CATEGORY_LABEL[f.appliesTo]} applicants
                          </span>
                        )}
                        {f.notes && (
                          <span className="block text-xs text-ink-secondary">{f.notes}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <NotOnRecord>Not on record yet.</NotOnRecord>
              )}
            </div>
          </div>
        </DetailSection>

        <DetailSection id="intakes" title="Intakes and deadlines" icon={CalendarClock}>
          {p.intakes.length ? (
            <DataTable caption="Intakes and application deadlines">
              <thead>
                <tr>
                  <th scope="col" className={tableHeadCell}>
                    Intake
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Applications open
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Deadline
                  </th>
                  <th scope="col" className={tableHeadCell}>
                    Applies to
                  </th>
                </tr>
              </thead>
              <tbody>
                {p.intakes.map((i) => (
                  <tr key={i.id}>
                    <th scope="row" className={`${tableCell} font-semibold`}>
                      {monthName(i.intakeMonth)}{' '}
                      <span className="font-normal text-ink-secondary">({i.academicYear})</span>
                    </th>
                    <td className={tableCell}>
                      {formatDate(i.applicationsOpen) ?? 'Not on record'}
                    </td>
                    <td className={tableCell}>
                      {i.applicationDeadline ? (
                        <>
                          {formatDate(i.applicationDeadline)}
                          <span className="block text-xs">
                            <DeadlineText date={i.applicationDeadline} />
                          </span>
                        </>
                      ) : (
                        'Not on record'
                      )}
                      {i.notes && (
                        <span className="block text-xs text-ink-secondary">{i.notes}</span>
                      )}
                    </td>
                    <td className={tableCell}>
                      {i.appliesTo ? STUDENT_CATEGORY_LABEL[i.appliesTo] : 'All applicants'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          ) : (
            <NotOnRecord>Verified intake dates and deadlines are not on record yet.</NotOnRecord>
          )}
        </DetailSection>

        <Scholarships programme={p} />
      </Container>
    </>
  )
}
