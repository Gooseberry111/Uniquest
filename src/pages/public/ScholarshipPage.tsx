import {
  Award,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Gift,
  Globe2,
  Users,
  Wallet,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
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
  SourceNote,
} from '@/components/detail/DetailLayout'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Container } from '@/components/layout/Container'
import { Flag } from '@/components/media/Flag'
import { DeadlineText } from '@/components/programmes/ProgrammeCard'
import { Badge } from '@/components/ui/badge'
import { PROVIDER_TYPE_LABEL } from '@/constants/catalog'
import { useScholarship } from '@/features/discovery/queries'
import { describeNationalities } from '@/features/discovery/nationalities'
import { countryNameFromCode } from '@/lib/flags'
import NotFoundPage from '@/pages/NotFoundPage'
import { paths } from '@/routes/paths'
import { fundingInWords, fundingLabel } from '@/utils/display'
import { formatDate, pluralize } from '@/utils/format'

function nationalitySummary(eligible: readonly string[]): string {
  const { kind, exceptEea, codes } = describeNationalities(eligible)
  if (kind === 'only') return pluralize(codes.length, 'nationality', 'nationalities')
  if (exceptEea) return 'Outside the EU and EEA'
  return codes.length === 1 ? `All except ${countryNameFromCode(codes[0]!)}` : 'Most nationalities'
}

/** Who may apply, or who may not when that list is shorter. */
function Nationalities({ eligible }: { eligible: readonly string[] }) {
  const { kind, exceptEea, codes } = describeNationalities(eligible)
  const names = codes
    .map((code) => ({ code, name: countryNameFromCode(code) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="flex flex-col gap-3">
      {kind === 'except' && (
        <p className="text-sm text-ink">
          {exceptEea
            ? `Open to people from outside the EU and the European Economic Area${names.length ? ', except from:' : '.'}`
            : 'Open to all nationalities except:'}
        </p>
      )}
      {names.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {names.map(({ code, name }) => (
            <li
              key={code}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm"
            >
              <Flag iso2={code} className="h-3" />
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function ScholarshipPage() {
  const { slug = '' } = useParams()
  const { data: s, isPending, error, refetch } = useScholarship(slug)

  if (isPending) return <DetailSkeleton />
  if (error)
    return (
      <Container className="py-16">
        <DataErrorState error={error} onRetry={() => void refetch()} />
      </Container>
    )
  if (!s) return <NotFoundPage />

  const amount = fundingLabel(s)

  return (
    <>
      <title>{`${s.name} | Uniquest`}</title>
      <DetailHeader>
        <Breadcrumbs
          items={[{ label: 'Scholarships', to: paths.scholarships }, { label: s.name }]}
        />
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Badge variant={s.fundingType === 'full' ? 'brand' : 'soft'} size="md">
            <Award aria-hidden="true" />
            {s.fundingType === 'full' ? 'Fully funded' : 'Partial funding'}
          </Badge>
          <Badge variant="neutral" size="md">
            {PROVIDER_TYPE_LABEL[s.providerType]}
          </Badge>
          <VerificationBadge verification={s.verification} />
        </div>
        <h1 className="mt-3 max-w-4xl text-[2rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-ink sm:text-[2.75rem]">
          {s.name}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-base text-ink-secondary">
          <Building2 className="size-4" aria-hidden="true" />
          {s.providerName}
          {s.country && (
            <>
              <span aria-hidden="true">·</span>
              <Flag iso2={s.country.iso2} className="h-3.5" />
              {s.country.name}
            </>
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ExternalButton href={s.officialUrl}>Apply on the official site</ExternalButton>
          <SaveButton kind="scholarships" id={s.id} itemName={s.name} variant="full" />
        </div>
        <FactGrid
          className="mt-8"
          facts={[
            {
              label: 'Funding',
              icon: Wallet,
              value: amount ?? fundingInWords(s) ?? 'The amount varies',
            },
            {
              label: 'Covers tuition',
              icon: ClipboardCheck,
              value:
                s.coversTuition === null
                  ? 'It depends, see below'
                  : s.coversTuition
                    ? 'Yes, in full'
                    : 'Not in full',
            },
            {
              label: 'Deadline',
              icon: CalendarClock,
              value: s.applicationDeadline ? (
                <DeadlineText date={s.applicationDeadline} />
              ) : (
                'Not on record'
              ),
            },
            {
              label: 'Eligible nationalities',
              icon: Globe2,
              value: s.openToAllNationalities
                ? 'All nationalities'
                : s.eligibleNationalities.length
                  ? nationalitySummary(s.eligibleNationalities)
                  : 'Not on record',
            },
          ]}
        />
      </DetailHeader>

      <Container className="grid grid-cols-1 gap-6 pt-6 pb-16 sm:pb-24 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          <DetailSection id="about" title="About this scholarship" icon={Award}>
            {s.description ? (
              <Prose text={s.description} />
            ) : (
              <NotOnRecord>A verified description is not on record yet.</NotOnRecord>
            )}
            <div className="mt-6">
              <SourceNote source={s.source} lastVerifiedAt={s.verification.lastVerifiedAt} />
            </div>
          </DetailSection>

          <DetailSection id="benefits" title="What it covers" icon={Gift}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-surface p-4">
                <dt className="text-xs text-ink-secondary">Funding amount</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {amount ?? fundingInWords(s) ?? 'Depends on the student, see the official page'}
                </dd>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <dt className="text-xs text-ink-secondary">Tuition coverage</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {s.coversTuition === null
                    ? 'Not specified'
                    : s.coversTuition
                      ? 'Covers tuition'
                      : 'Does not cover tuition'}
                </dd>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <dt className="text-xs text-ink-secondary">Living allowance</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {s.livingAllowance ?? 'Not specified'}
                </dd>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <dt className="text-xs text-ink-secondary">Other benefits</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {s.otherBenefits ?? 'Not specified'}
                </dd>
              </div>
            </dl>
          </DetailSection>

          <DetailSection id="eligibility" title="Eligibility" icon={Users}>
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Nationalities</h3>
                {s.openToAllNationalities ? (
                  <p className="text-sm text-ink">Open to applicants of all nationalities.</p>
                ) : s.eligibleNationalities.length ? (
                  <Nationalities eligible={s.eligibleNationalities} />
                ) : (
                  <NotOnRecord>
                    Eligible nationalities are not on record. Check the provider’s official page.
                  </NotOnRecord>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Degree levels</h3>
                <p className="text-sm text-ink">
                  {s.degreeLevels.length
                    ? s.degreeLevels.map((l) => l.name).join(', ')
                    : 'Not restricted on record'}
                </p>
              </div>
              {s.subjects.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink">Subjects</h3>
                  <p className="text-sm text-ink">{s.subjects.map((x) => x.name).join(', ')}</p>
                </div>
              )}
              {s.programmes.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink">Eligible programmes</h3>
                  <ul className="flex flex-col gap-1.5">
                    {s.programmes.map((p) => (
                      <li key={p.slug}>
                        <Link
                          to={paths.programme(p.slug)}
                          className="text-sm font-semibold text-primary hover:underline"
                        >
                          {p.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Academic requirements</h3>
                {s.academicRequirements ? (
                  <Prose text={s.academicRequirements} />
                ) : (
                  <p className="text-sm text-ink-secondary">Not specified on record.</p>
                )}
              </div>
            </div>
          </DetailSection>

          <DetailSection id="documents" title="Required documents" icon={FileText}>
            {s.requiredDocuments ? (
              <Prose text={s.requiredDocuments} />
            ) : (
              <NotOnRecord>
                Required documents are not on record. Check the provider’s official page.
              </NotOnRecord>
            )}
          </DetailSection>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-[1.5rem] border border-line bg-white p-6 shadow-soft">
            <h2 className="text-base font-bold text-ink">Key dates</h2>
            <dl className="mt-4 flex flex-col gap-3 text-sm">
              <div>
                <dt className="text-xs text-ink-secondary">Application deadline</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {formatDate(s.applicationDeadline) ?? 'Not on record'}
                </dd>
                {s.applicationDeadline && (
                  <dd className="text-xs">
                    <DeadlineText date={s.applicationDeadline} />
                  </dd>
                )}
              </div>
              {s.deadlineNotes && (
                <p className="text-xs leading-relaxed text-ink-secondary">{s.deadlineNotes}</p>
              )}
            </dl>
            {s.university && (
              <Link
                to={paths.university(s.university.slug)}
                className="mt-5 flex items-center gap-2 rounded-xl bg-lavender-soft px-4 py-3 text-sm font-semibold text-primary hover:bg-lavender"
              >
                <Building2 className="size-4" aria-hidden="true" />
                {s.university.name}
              </Link>
            )}
            <p className="mt-5 text-xs leading-relaxed text-ink-secondary">
              Uniquest does not award scholarships. Funding decisions are made only by the provider.
            </p>
          </div>
        </aside>
      </Container>
    </>
  )
}
