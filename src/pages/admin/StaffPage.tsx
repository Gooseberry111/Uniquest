import { FilePlus2, History, PencilLine, Trash2, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AdminPageHeader, Panel, RoleOnly, Stat } from '@/components/admin/AdminPage'
import { ACCESS_LABEL, formatDateTime } from '@/features/admin/labels'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { NativeSelect } from '@/components/ui/native-select'
import { useActivity, useStaffActivity } from '@/features/admin/platform-queries'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import type { ActivityEntry, StaffMember } from '@/services/platform-admin'
import { formatDate, formatNumber } from '@/utils/format'

const PERIODS = [7, 30, 90, 365] as const

/** What each audited table holds, in words. */
const TABLE_LABEL: Record<string, string> = {
  universities: 'University',
  programmes: 'Programme',
  scholarships: 'Scholarship',
  tuition_fees: 'Tuition fee',
  programme_intakes: 'Intake',
  admission_requirements: 'Entry requirement',
  language_requirements: 'Language requirement',
  required_documents: 'Required document',
  application_fees: 'Application fee',
  scholarship_degree_levels: 'Scholarship degree',
  scholarship_subjects: 'Scholarship subject',
  scholarship_programmes: 'Scholarship programme',
  scholarship_eligibility: 'Scholarship nationality',
  campuses: 'Campus',
  faculties: 'Faculty',
  departments: 'Department',
  data_sources: 'Source',
  countries: 'Country',
  cities: 'City',
  currencies: 'Currency',
  degree_levels: 'Degree level',
  subject_categories: 'Subject',
  country_resources: 'Country guide link',
  living_costs: 'Living cost',
  exchange_rates: 'Exchange rate',
  platform_settings: 'Setting',
  user_roles: 'Access',
}

const AREAS: { value: string; label: string }[] = [
  { value: '', label: 'Everything' },
  { value: 'universities', label: 'Universities' },
  { value: 'programmes', label: 'Programmes' },
  { value: 'scholarships', label: 'Scholarships' },
  { value: 'tuition_fees', label: 'Tuition fees' },
  { value: 'programme_intakes', label: 'Intakes' },
  { value: 'living_costs', label: 'Living costs' },
  { value: 'data_sources', label: 'Sources' },
  { value: 'platform_settings', label: 'Settings' },
  { value: 'user_roles', label: 'Access' },
  { value: 'exchange_rates', label: 'Exchange rates' },
]

const ENTITY_PATH = {
  universities: paths.adminUniversities,
  programmes: paths.adminProgrammes,
  scholarships: paths.adminScholarships,
}

const VERB = { INSERT: 'added', UPDATE: 'changed', DELETE: 'removed' } as const
const ICON = { INSERT: FilePlus2, UPDATE: PencilLine, DELETE: Trash2 } as const

const columns = (list: string[]) =>
  list
    .filter((c) => !['updated_at', 'created_at'].includes(c))
    .map((c) => c.replace(/_id$/, '').replace(/_/g, ' '))
    .join(', ')

function StaffCard({
  member: m,
  onShow,
  active,
}: {
  member: StaffMember
  onShow: () => void
  active: boolean
}) {
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-[1.25rem] border bg-white p-5 shadow-soft',
        active ? 'border-primary/40 ring-4 ring-primary/8' : 'border-line',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-ink">{m.name ?? m.email}</h3>
          <p className="truncate text-sm text-ink-secondary">{m.email}</p>
        </div>
        <Badge variant={m.access === 'admin' ? 'brand' : 'neutral'} size="sm">
          {ACCESS_LABEL[m.access]}
        </Badge>
      </div>
      <dl className="grid grid-cols-4 gap-2">
        <Stat label="Changes" value={formatNumber(m.changes)} />
        <Stat label="Added" value={formatNumber(m.created)} />
        <Stat label="Sent" value={formatNumber(m.submitted)} />
        <Stat label="Reviewed" value={formatNumber(m.reviewed)} />
      </dl>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-xs text-ink-secondary">
          {m.lastActive ? `Last active ${formatDate(m.lastActive)}` : 'No activity yet'}
          {m.staffSince && ` · staff since ${formatDate(m.staffSince)}`}
        </p>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Activity of ${m.name ?? m.email}`}
          aria-pressed={active}
          onClick={onShow}
        >
          <History aria-hidden="true" />
          Activity
        </Button>
      </div>
    </li>
  )
}

function Entry({ entry: e }: { entry: ActivityEntry }) {
  const Icon = ICON[e.action]
  const thing = TABLE_LABEL[e.table] ?? e.table.replace(/_/g, ' ')
  const changed = e.action === 'UPDATE' ? columns(e.columns) : ''
  return (
    <li className="flex gap-3 py-3.5">
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
          e.action === 'DELETE' ? 'bg-danger-soft text-danger' : 'bg-lavender text-primary',
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">
          <span className="font-semibold">{e.actorName ?? 'System'}</span> {VERB[e.action]}{' '}
          {thing.toLowerCase()}
          {e.label && (
            <>
              {' '}
              {e.link ? (
                <Link
                  to={`${ENTITY_PATH[e.link.entity]}/${e.link.id}`}
                  className="font-semibold break-words text-primary hover:underline"
                >
                  {e.label}
                </Link>
              ) : (
                <span className="font-semibold break-words">{e.label}</span>
              )}
            </>
          )}
          {!e.label && e.link && (
            <>
              {' '}
              <Link
                to={`${ENTITY_PATH[e.link.entity]}/${e.link.id}`}
                className="font-semibold text-primary hover:underline"
              >
                on its {TABLE_LABEL[e.link.entity]?.toLowerCase()}
              </Link>
            </>
          )}
        </p>
        {changed && <p className="mt-0.5 text-xs break-words text-ink-secondary">{changed}</p>}
      </div>
      <time dateTime={e.at} className="shrink-0 text-xs text-ink-secondary">
        {formatDateTime(e.at)}
      </time>
    </li>
  )
}

function ActivityLog({ staff }: { staff: readonly StaffMember[] }) {
  const [params, setParams] = useSearchParams()
  const actor = params.get('person')
  const table = params.get('area') || null
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useActivity({ actor, table })
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const entries = data?.pages.flat() ?? []

  return (
    <Panel
      id="activity"
      title="Activity log"
      description="Every change to records, settings and access, newest first. Values themselves stay private."
      icon={History}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <NativeSelect
          aria-label="Person"
          value={actor ?? ''}
          onChange={(e) => set('person', e.target.value)}
        >
          <option value="">Everyone</option>
          {staff.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name ?? m.email}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Area"
          value={table ?? ''}
          onChange={(e) => set('area', e.target.value)}
        >
          {AREAS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isPending ? (
        <Skeleton className="mt-4 h-64" />
      ) : error ? (
        <div className="mt-4">
          <DataErrorState error={error} onRetry={() => void refetch()} />
        </div>
      ) : entries.length ? (
        <>
          <ul aria-label="Changes" className="mt-2 divide-y divide-line">
            {entries.map((e) => (
              <Entry key={e.id} entry={e} />
            ))}
          </ul>
          {hasNextPage && (
            <Button
              variant="outline"
              className="mt-3 w-full sm:w-auto"
              loading={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              Show older changes
            </Button>
          )}
        </>
      ) : (
        <p className="mt-4 text-sm text-ink-secondary">Nothing has changed here yet.</p>
      )}
    </Panel>
  )
}

function Staff() {
  const [params, setParams] = useSearchParams()
  const [days, setDays] = useState<number>(30)
  const { data, isPending, error, refetch } = useStaffActivity(days)
  const person = params.get('person')

  return (
    <>
      <Panel
        id="staff"
        title="Staff"
        description={`What each editor, reviewer and administrator did in the last ${days} days.`}
        icon={UsersRound}
        actions={
          <NativeSelect
            aria-label="Period"
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
            wrapperClassName="w-40"
            className="h-10 text-sm"
          >
            {PERIODS.map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </NativeSelect>
        }
      >
        {isPending ? (
          <Skeleton className="h-48" />
        ) : error ? (
          <DataErrorState error={error} onRetry={() => void refetch()} />
        ) : data.length ? (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.map((m) => (
              <StaffCard
                key={m.id}
                member={m}
                active={person === m.id}
                onShow={() => {
                  const next = new URLSearchParams(params)
                  if (person === m.id) next.delete('person')
                  else next.set('person', m.id)
                  setParams(next, { replace: true })
                  requestAnimationFrame(() =>
                    document.getElementById('activity-title')?.scrollIntoView({ block: 'start' }),
                  )
                }}
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={UsersRound}
            titleAs="h3"
            title="No staff yet"
            description="Give someone editor access on the Users page."
          />
        )}
      </Panel>
      <ActivityLog staff={data ?? []} />
    </>
  )
}

export default function StaffPage() {
  return (
    <RoleOnly role="admin" title="Staff">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <title>Staff | Uniquest admin</title>
        <AdminPageHeader
          eyebrow="Platform"
          title="Staff"
          description="Who works on the catalogue, what they did and when."
        />
        <Staff />
      </div>
    </RoleOnly>
  )
}
