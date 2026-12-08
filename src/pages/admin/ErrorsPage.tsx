import { Bug, CircleCheck, RotateCcw, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { AdminPageHeader, RoleOnly } from '@/components/admin/AdminPage'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { formatDateTime } from '@/features/admin/labels'
import {
  useDeleteErrorReport,
  useErrorReports,
  useSetErrorReportFixed,
} from '@/features/admin/platform-queries'
import { notify } from '@/lib/notice'
import { cn } from '@/lib/utils'
import { ERROR_REPORTS_SHOWN, type ErrorReportEntry } from '@/services/platform-admin'
import { formatNumber, pluralize } from '@/utils/format'

type Status = 'open' | 'fixed'
const TABS: { value: Status; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'fixed', label: 'Fixed' },
]

function ReportRow({ report: r }: { report: ErrorReportEntry }) {
  const setFixed = useSetErrorReportFixed()
  const remove = useDeleteErrorReport()
  const fixed = r.resolvedAt !== null
  const busy = setFixed.isPending || remove.isPending

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words text-ink">{r.message}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
            <Badge variant={r.occurrences > 9 && !fixed ? 'warning' : 'neutral'} size="sm">
              {pluralize(r.occurrences, 'time')}
            </Badge>
            <span>Last {formatDateTime(r.lastSeen)}</span>
            <span>First {formatDateTime(r.firstSeen)}</span>
            <span className="break-all">
              Page <code className="font-mono text-ink">{r.path}</code>
            </span>
            {r.release && (
              <span>
                Release <code className="font-mono text-ink">{r.release}</code>
              </span>
            )}
            {fixed && <span>Marked fixed {formatDateTime(r.resolvedAt)}</span>}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            aria-label={`${fixed ? 'Reopen' : 'Mark fixed'}: ${r.message}`}
            onClick={() =>
              setFixed.mutate(
                { id: r.id, fixed: !fixed },
                {
                  onSuccess: () =>
                    notify({
                      text: fixed ? 'Reopened.' : 'Marked fixed. It reopens if it happens again.',
                      tone: 'success',
                    }),
                  onError: (e) => notify({ text: e.message, tone: 'error' }),
                },
              )
            }
          >
            {fixed ? <RotateCcw aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
            {fixed ? 'Reopen' : 'Mark fixed'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            aria-label={`Delete: ${r.message}`}
            className="text-danger hover:bg-danger-soft hover:text-danger"
            onClick={() => {
              if (window.confirm('Delete this report? If it happens again it comes back as new.'))
                remove.mutate(r.id, {
                  onSuccess: () => notify({ text: 'Report deleted.', tone: 'success' }),
                  onError: (e) => notify({ text: e.message, tone: 'error' }),
                })
            }}
          >
            <Trash2 aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
      {r.stack && (
        <details className="group rounded-xl bg-surface">
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-primary select-none">
            Where it happened
          </summary>
          <pre className="max-h-64 overflow-auto px-3 pb-3 font-mono text-[0.75rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink-secondary">
            {r.stack}
          </pre>
        </details>
      )}
    </li>
  )
}

function Reports({ status }: { status: Status }) {
  const { data, isPending, error, refetch } = useErrorReports(status)
  if (isPending) return <Skeleton className="h-80 rounded-[1.25rem]" />
  if (error) return <DataErrorState error={error} onRetry={() => void refetch()} />
  if (!data.items.length)
    return (
      <EmptyState
        icon={status === 'open' ? CircleCheck : Bug}
        titleAs="h2"
        title={status === 'open' ? 'No open errors' : 'Nothing marked fixed yet'}
        description={
          status === 'open'
            ? 'Nobody has met an unexpected error on the live site, or every report is marked fixed.'
            : 'Reports you mark fixed are kept here for 90 days.'
        }
        className="bg-white"
      />
    )
  return (
    <>
      <p role="status" className="text-sm text-ink-secondary">
        {pluralize(data.total, status === 'open' ? 'open error' : 'fixed error')}
        {data.total > ERROR_REPORTS_SHOWN &&
          `, showing the ${formatNumber(ERROR_REPORTS_SHOWN)} seen most recently`}
      </p>
      <ul
        aria-label={status === 'open' ? 'Open errors' : 'Fixed errors'}
        className="divide-y divide-line overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft"
      >
        {data.items.map((r) => (
          <ReportRow key={r.id} report={r} />
        ))}
      </ul>
    </>
  )
}

export default function ErrorsPage() {
  const [params, setParams] = useSearchParams()
  const status: Status = params.get('status') === 'fixed' ? 'fixed' : 'open'

  return (
    <RoleOnly role="admin" title="Errors">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <title>Errors | Uniquest admin</title>
        <AdminPageHeader
          eyebrow="Platform"
          title="Errors"
          description="Unexpected errors visitors met on the live site, one row per fault. Reports hold no names, emails or searches."
        />
        <div role="tablist" aria-label="Errors to show" className="flex gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.value}
              role="tab"
              type="button"
              aria-selected={status === t.value}
              onClick={() => setParams(t.value === 'open' ? {} : { status: t.value })}
              className={cn(
                'h-9 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors',
                status === t.value
                  ? 'bg-primary text-white'
                  : 'bg-white text-ink shadow-soft hover:bg-lavender-soft',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Reports status={status} />
      </div>
    </RoleOnly>
  )
}
