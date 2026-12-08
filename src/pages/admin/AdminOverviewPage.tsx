import {
  ArrowRight,
  BookOpen,
  Building2,
  CircleAlert,
  FileCheck2,
  HandCoins,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Skeleton } from '@/components/ui/feedback'
import { useAdminOverview } from '@/features/admin/queries'
import { STATUS_LABEL } from '@/features/admin/workflow'
import { paths } from '@/routes/paths'
import type { AdminOverview } from '@/services/admin'
import type { VerificationStatus } from '@/types/catalog'
import { formatNumber } from '@/utils/format'

const STATUSES: VerificationStatus[] = [
  'draft',
  'submitted',
  'under_review',
  'verified',
  'rejected',
  'needs_updating',
  'archived',
]

const total = (counts: Partial<Record<VerificationStatus, number>>) =>
  Object.values(counts).reduce((a, b) => a + Number(b ?? 0), 0)

function EntityCard({
  title,
  icon: Icon,
  counts,
  to,
}: {
  title: string
  icon: LucideIcon
  counts: AdminOverview['universities']
  to: string
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col gap-4 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex size-11 items-center justify-center rounded-xl bg-lavender text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <ArrowRight
          className="size-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </div>
      <div>
        <p className="text-sm text-ink-secondary">{title}</p>
        <p className="text-3xl font-bold tracking-tight text-ink">{formatNumber(total(counts))}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {STATUSES.filter((s) => counts[s]).map((s) => (
          <div key={s} className="flex justify-between gap-2">
            <dt className="text-ink-secondary">{STATUS_LABEL[s]}</dt>
            <dd className="font-semibold text-ink">{formatNumber(Number(counts[s]))}</dd>
          </div>
        ))}
      </dl>
    </Link>
  )
}

function Metric({
  label,
  value,
  icon: Icon,
  tone = 'brand',
  to,
}: {
  label: string
  value: number
  icon: LucideIcon
  tone?: 'brand' | 'warning'
  to?: string
}) {
  const body = (
    <>
      <span
        className={`inline-flex size-11 items-center justify-center rounded-xl ${tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-lavender text-primary'}`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-sm text-ink-secondary">{label}</p>
        <p className="text-2xl font-bold tracking-tight text-ink">{formatNumber(value)}</p>
      </div>
    </>
  )
  const cls =
    'flex items-center gap-4 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft'
  return to ? (
    <Link
      to={to}
      className={`${cls} transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

const ENTITY_PATH = {
  universities: paths.adminUniversities,
  programmes: paths.adminProgrammes,
  scholarships: paths.adminScholarships,
}

export default function AdminOverviewPage() {
  const { data, isPending, error, refetch } = useAdminOverview()

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <title>Admin overview | Uniquest</title>
      <header>
        <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
          Administration
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Overview</h1>
        <p className="mt-1 text-ink-secondary">The state of the catalogue right now.</p>
      </header>

      {isPending ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-[1.25rem]" />
          ))}
        </div>
      ) : error ? (
        <DataErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Waiting for review"
              value={(['universities', 'programmes', 'scholarships'] as const).reduce(
                (n, k) => n + Number(data[k].submitted ?? 0) + Number(data[k].under_review ?? 0),
                0,
              )}
              icon={FileCheck2}
              to={paths.adminVerification}
            />
            <Metric
              label="Verification overdue"
              value={data.outdated}
              icon={CircleAlert}
              tone="warning"
            />
            {data.users !== null && (
              <Metric label="Registered users" value={data.users} icon={Users} />
            )}
            {data.staff !== null && (
              <Metric label="Staff members" value={data.staff} icon={Users} />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <EntityCard
              title="Universities"
              icon={Building2}
              counts={data.universities}
              to={paths.adminUniversities}
            />
            <EntityCard
              title="Programmes"
              icon={BookOpen}
              counts={data.programmes}
              to={paths.adminProgrammes}
            />
            <EntityCard
              title="Scholarships"
              icon={HandCoins}
              counts={data.scholarships}
              to={paths.adminScholarships}
            />
          </div>

          <section
            aria-labelledby="recent-title"
            className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-6"
          >
            <h2 id="recent-title" className="text-base font-bold text-ink">
              Recent changes
            </h2>
            {data.recent.length ? (
              <ul className="mt-4 divide-y divide-line">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      {r.action === 'DELETE' ? (
                        <p className="truncate text-sm font-semibold text-ink">
                          {r.label ?? 'Deleted record'}
                        </p>
                      ) : (
                        <Link
                          to={`${ENTITY_PATH[r.table_name]}/${r.record_key}`}
                          className="block truncate text-sm font-semibold text-ink hover:text-primary"
                        >
                          {r.label ?? 'Untitled'}
                        </Link>
                      )}
                      <p className="text-xs text-ink-secondary">
                        {r.action === 'INSERT'
                          ? 'Created'
                          : r.action === 'DELETE'
                            ? 'Deleted'
                            : `Changed ${r.changed_columns?.slice(0, 4).join(', ') ?? ''}`}
                        {' · '}
                        {r.changed_by_name ??
                          (r.action === 'INSERT' ? 'System import' : 'Staff member')}
                      </p>
                    </div>
                    <time className="text-xs text-ink-secondary" dateTime={r.changed_at}>
                      {new Date(r.changed_at).toLocaleString('en-GB', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-secondary">No changes yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
