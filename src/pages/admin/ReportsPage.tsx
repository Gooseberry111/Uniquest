import { ChevronDown, CircleCheck, Download, Globe2, RefreshCw, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { AdminPageHeader, Panel } from '@/components/admin/AdminPage'
import { formatDateTime } from '@/features/admin/labels'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { toCsv } from '@/features/admin/csv'
import { useQualityReport } from '@/features/admin/platform-queries'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import { downloadText, fileDate } from '@/lib/download'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { QualityCheck, QualityEntity, QualityReport } from '@/services/platform-admin'
import type { VerificationStatus } from '@/types/catalog'
import { formatDate, formatNumber, pluralize } from '@/utils/format'

interface CheckSpec {
  check: string
  entity: QualityEntity
  title: string
  why: string
  /** How to read an item's detail value. */
  detail?: (value: string) => string
}

const ENTITY_WORD: Record<QualityEntity, string> = {
  universities: 'Universities',
  programmes: 'Programmes',
  scholarships: 'Scholarships',
  countries: 'Countries',
}

/** Most urgent first. Students see problems in this order of harm. */
function checkSpecs(maxAge: number): CheckSpec[] {
  const overdue = (entity: QualityEntity): CheckSpec => ({
    check: 'overdue',
    entity,
    title: `${ENTITY_WORD[entity]} due for checking`,
    why: `Verified more than ${maxAge} days ago. Check the official page again, then verify.`,
    detail: (v) => `Verified ${formatDate(v)}`,
  })
  const duplicate = (entity: QualityEntity, scope: string): CheckSpec => ({
    check: 'duplicate',
    entity,
    title: `Possible duplicate ${entity}`,
    why: `The same name ${scope}. Keep one and archive the other.`,
  })
  const noSource = (entity: QualityEntity): CheckSpec => ({
    check: 'no_source',
    entity,
    title: `${ENTITY_WORD[entity]} without an official source`,
    why: 'A reviewer can’t verify a record until it links to the official page.',
  })
  return [
    overdue('universities'),
    overdue('programmes'),
    overdue('scholarships'),
    {
      check: 'closed',
      entity: 'scholarships',
      title: 'Scholarships whose deadline has passed',
      why: 'Still published, so students can prepare. Add the next round’s date once it is announced.',
      detail: (v) => `Closed ${formatDate(v)}`,
    },
    {
      check: 'no_deadline_ahead',
      entity: 'programmes',
      title: 'Programmes with no deadline ahead',
      why: 'Every application deadline on record has passed. Add the next intake.',
      detail: (v) => `Last deadline ${formatDate(v)}`,
    },
    duplicate('universities', 'in the same country'),
    duplicate('programmes', 'at the same university and degree level'),
    duplicate('scholarships', 'from the same provider'),
    noSource('universities'),
    noSource('programmes'),
    noSource('scholarships'),
    {
      check: 'no_fees',
      entity: 'programmes',
      title: 'Programmes without tuition fees',
      why: 'The cost calculator and budget matching can’t include them.',
    },
    {
      check: 'no_intake',
      entity: 'programmes',
      title: 'Programmes without intakes',
      why: 'Students can’t see when the programme starts or when to apply.',
    },
    {
      check: 'no_english',
      entity: 'programmes',
      title: 'English taught programmes without an English requirement',
      why: 'Matching reports “insufficient information” for English until one is added.',
    },
    {
      check: 'no_official_page',
      entity: 'programmes',
      title: 'Programmes without an official page',
      why: 'Students need the university’s own page to apply.',
    },
    {
      check: 'no_website',
      entity: 'universities',
      title: 'Universities without a website',
      why: 'The profile has no link to the university’s own site.',
    },
    {
      check: 'no_description',
      entity: 'universities',
      title: 'Universities without a description',
      why: 'The profile page opens without an introduction.',
    },
    {
      check: 'no_living_costs',
      entity: 'countries',
      title: 'Countries without living costs',
      why: 'Total budgets and the cost calculator leave living costs out there.',
    },
    {
      check: 'stale_draft',
      entity: 'universities',
      title: 'University drafts untouched for 30 days',
      why: 'Finish and send them for review, or delete them.',
      detail: (v) => `Last edited ${formatDate(v)}`,
    },
    {
      check: 'stale_draft',
      entity: 'programmes',
      title: 'Programme drafts untouched for 30 days',
      why: 'Finish and send them for review, or delete them.',
      detail: (v) => `Last edited ${formatDate(v)}`,
    },
    {
      check: 'stale_draft',
      entity: 'scholarships',
      title: 'Scholarship drafts untouched for 30 days',
      why: 'Finish and send them for review, or delete them.',
      detail: (v) => `Last edited ${formatDate(v)}`,
    },
  ]
}

const ITEM_PATH = {
  universities: paths.adminUniversities,
  programmes: paths.adminProgrammes,
  scholarships: paths.adminScholarships,
}

const itemPath = (entity: QualityEntity, id: string) =>
  entity === 'countries'
    ? `${paths.adminLivingCosts}?country=${encodeURIComponent(id)}`
    : `${ITEM_PATH[entity]}/${id}`

function CheckCard({
  spec,
  result,
  canEditCosts,
}: {
  spec: CheckSpec
  result: QualityCheck
  canEditCosts: boolean
}) {
  const more = result.count - result.items.length
  return (
    <details className="group rounded-[1.25rem] border border-line bg-white shadow-soft open:shadow-lift">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <TriangleAlert className="size-4.5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{spec.title}</span>
          <span className="mt-0.5 block text-sm text-ink-secondary">{spec.why}</span>
        </span>
        <Badge variant="warning" size="md" className="shrink-0">
          {formatNumber(result.count)}
        </Badge>
        <ChevronDown
          className="mt-1.5 size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y divide-line border-t border-line px-4 sm:px-5">
        {result.items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
          >
            {spec.entity !== 'countries' || canEditCosts ? (
              <Link
                to={itemPath(spec.entity, item.id)}
                className="min-w-0 text-sm font-semibold break-words text-ink hover:text-primary hover:underline"
              >
                {item.label}
              </Link>
            ) : (
              <span className="text-sm font-semibold text-ink">{item.label}</span>
            )}
            <span className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
              {item.detail && spec.detail
                ? spec.detail(item.detail)
                : spec.check === 'duplicate'
                  ? item.detail
                  : null}
              {item.status && <StatusBadge status={item.status as VerificationStatus} />}
            </span>
          </li>
        ))}
        {more > 0 && (
          <li className="py-2.5 text-sm text-ink-secondary">
            And {pluralize(more, 'more record')}. Download the report for the full list.
          </li>
        )}
      </ul>
    </details>
  )
}

function reportCsv(report: QualityReport, specs: CheckSpec[]): string {
  const rows = specs.flatMap((spec) => {
    const result = report.checks.find((c) => c.check === spec.check && c.entity === spec.entity)
    return (result?.items ?? []).map((i) => [
      spec.title,
      ENTITY_WORD[spec.entity],
      i.label,
      i.detail ?? '',
      i.status ?? '',
      i.id,
    ])
  })
  return toCsv([['Problem', 'Kind', 'Record', 'Detail', 'Status', 'Id'], ...rows])
}

function Coverage({ report }: { report: QualityReport }) {
  return (
    <Panel
      id="coverage"
      title="Coverage by country"
      description="Verified records students can see in each published country."
      icon={Globe2}
    >
      <div
        role="region"
        aria-label="Coverage table"
        tabIndex={0}
        className="-mx-5 overflow-x-auto rounded-lg px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:-mx-6 sm:px-6"
      >
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-secondary">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Country
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Universities
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Programmes
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Scholarships
              </th>
              <th scope="col" className="py-2 pl-3 font-semibold">
                Living costs
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {report.coverage.map((c) => (
              <tr key={c.slug}>
                <th scope="row" className="py-2.5 pr-3 font-semibold text-ink">
                  {c.country}
                  <span className="ml-2 text-xs font-normal text-ink-secondary">{c.region}</span>
                </th>
                {[c.universities, c.programmes, c.scholarships].map((n, i) => (
                  <td
                    key={i}
                    className={cn(
                      'px-3 py-2.5 text-right tabular-nums',
                      n === 0 ? 'font-semibold text-warning' : 'text-ink',
                    )}
                  >
                    {formatNumber(n)}
                  </td>
                ))}
                <td className="py-2.5 pl-3">
                  {c.living_costs ? (
                    <span className="font-medium text-success">Added</span>
                  ) : (
                    <span className="font-semibold text-warning">Missing</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

export default function ReportsPage() {
  const { roles } = useAuth()
  const { data, isPending, error, refetch, isRefetching } = useQualityReport()
  const specs = checkSpecs(data?.max_age_days ?? 365)
  const results = specs.map((spec) => ({
    spec,
    result: data?.checks.find((c) => c.check === spec.check && c.entity === spec.entity),
  }))
  const failing = results.filter((r) => r.result)
  const issues = failing.reduce((n, r) => n + (r.result?.count ?? 0), 0)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <title>Data quality | Uniquest admin</title>
      <AdminPageHeader
        eyebrow="Platform"
        title="Data quality"
        description="What needs attention in the catalogue, worked out from the live records each time you open this page."
        actions={
          data && (
            <>
              <Button
                variant="outline"
                loading={isRefetching}
                onClick={() => void refetch()}
                aria-label="Check again"
              >
                <RefreshCw aria-hidden="true" />
                Check again
              </Button>
              <Button
                variant="outline"
                disabled={!issues}
                onClick={() =>
                  downloadText(`uniquest-data-quality-${fileDate()}.csv`, reportCsv(data, specs))
                }
              >
                <Download aria-hidden="true" />
                Download CSV
              </Button>
            </>
          )
        }
      />

      {isPending ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-[1.25rem]" />
          ))}
        </div>
      ) : error ? (
        <DataErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <dt className="text-sm text-ink-secondary">Checks passing</dt>
              <dd className="mt-1 text-2xl font-bold tracking-tight text-ink">
                {specs.length - failing.length} of {specs.length}
              </dd>
            </div>
            <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <dt className="text-sm text-ink-secondary">Records to look at</dt>
              <dd
                className={cn(
                  'mt-1 text-2xl font-bold tracking-tight',
                  issues ? 'text-warning' : 'text-success',
                )}
              >
                {formatNumber(issues)}
              </dd>
            </div>
            <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <dt className="text-sm text-ink-secondary">Checked</dt>
              <dd className="mt-1 text-2xl font-bold tracking-tight text-ink">
                {formatDateTime(data.generated_at)}
              </dd>
            </div>
          </dl>

          <section aria-labelledby="problems-title" className="flex flex-col gap-3">
            <h2 id="problems-title" className="text-lg font-bold tracking-tight text-ink">
              {failing.length ? 'Needs attention' : 'Everything checks out'}
            </h2>
            {failing.map(({ spec, result }) => (
              <CheckCard
                key={`${spec.check}-${spec.entity}`}
                spec={spec}
                result={result!}
                canEditCosts={hasRole(roles, 'admin')}
              />
            ))}
            {failing.length < specs.length && (
              <div className="rounded-[1.25rem] border border-line bg-white p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-success">
                  <CircleCheck className="size-4" aria-hidden="true" />
                  Passing
                </h3>
                <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-ink-secondary md:grid-cols-2">
                  {results
                    .filter((r) => !r.result)
                    .map(({ spec }) => (
                      <li key={`${spec.check}-${spec.entity}`}>{spec.title}</li>
                    ))}
                </ul>
              </div>
            )}
          </section>

          <Coverage report={data} />
        </>
      )}
    </div>
  )
}
