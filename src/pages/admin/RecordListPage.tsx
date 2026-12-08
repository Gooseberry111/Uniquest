import { Plus, Search, SearchX, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ExportButton } from '@/components/admin/ExportButton'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { Pagination } from '@/components/ui/pagination'
import { ENTITIES } from '@/features/admin/entities'
import { useRecordList } from '@/features/admin/queries'
import type { EntityKey } from '@/features/admin/types'
import { STATUS_LABEL } from '@/features/admin/workflow'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { ADMIN_PAGE_SIZE } from '@/services/admin'
import { paths } from '@/routes/paths'
import type { VerificationStatus } from '@/types/catalog'
import { formatDate } from '@/utils/format'

const FILTERS: (VerificationStatus | 'all')[] = [
  'all',
  'draft',
  'submitted',
  'under_review',
  'verified',
  'rejected',
  'needs_updating',
  'archived',
]
const isStatus = (v: string | null): v is VerificationStatus | 'all' =>
  FILTERS.includes(v as VerificationStatus)

export function RecordListPage({ entity }: { entity: EntityKey }) {
  const config = ENTITIES[entity]
  const { roles } = useAuth()
  const [params, setParams] = useSearchParams()
  const status = isStatus(params.get('status'))
    ? (params.get('status') as VerificationStatus | 'all')
    : 'all'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const [search, setSearch] = useState(q)
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== q) {
        const next = new URLSearchParams(params)
        if (search.trim()) next.set('q', search)
        else next.delete('q')
        next.delete('page')
        setParams(next, { replace: true })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [search, q, params, setParams])

  const { data, isPending, error, refetch, isPlaceholderData } = useRecordList(entity, {
    q,
    status,
    page,
  })
  const title = config.plural[0]!.toUpperCase() + config.plural.slice(1)

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <title>{`${title} | Uniquest admin`}</title>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
            Catalogue
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{title}</h1>
        </div>
        {hasRole(roles, 'editor') && (
          <div className="flex flex-wrap gap-2">
            <ExportButton entity={entity} />
            <Button asChild variant="outline">
              <Link to={`${paths.adminImport}?kind=${entity}`}>
                <Upload aria-hidden="true" />
                Import
              </Link>
            </Button>
            <Button asChild>
              <Link to="new">
                <Plus aria-hidden="true" />
                New {config.singular}
              </Link>
            </Button>
          </div>
        )}
      </header>

      <div className="flex flex-col gap-3 rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${config.plural} by ${config.labelField === 'title' ? 'title' : 'name'}`}
            aria-label={`Search ${config.plural}`}
            className="h-11 w-full rounded-xl border border-line bg-white pr-4 pl-10 text-sm focus:border-primary focus:ring-4 focus:ring-primary/12 focus:outline-none"
          />
        </div>
        <div
          role="tablist"
          aria-label="Filter by status"
          className="scroll-rail flex gap-1.5 overflow-x-auto"
        >
          {FILTERS.map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              aria-selected={status === s}
              onClick={() => set('status', s === 'all' ? null : s)}
              className={cn(
                'h-9 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors',
                status === s
                  ? 'bg-primary text-white'
                  : 'bg-surface text-ink hover:bg-lavender-soft',
              )}
            >
              {s === 'all' ? 'All' : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <Skeleton className="h-96 rounded-[1.25rem]" />
      ) : error ? (
        <DataErrorState error={error} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          titleAs="h2"
          title={q || status !== 'all' ? `No ${config.plural} match` : `No ${config.plural} yet`}
          description={
            q || status !== 'all'
              ? 'Try a different search or status.'
              : `Create the first ${config.singular} to get started.`
          }
        />
      ) : (
        <div
          className={cn(
            'overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft transition-opacity',
            isPlaceholderData && 'opacity-60',
          )}
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="hidden bg-surface text-xs tracking-wide text-ink-secondary uppercase sm:table-header-group">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">
                  {config.labelField === 'title' ? 'Title' : 'Name'}
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="hidden px-5 py-3 font-semibold md:table-cell">
                  Last verified
                </th>
                <th scope="col" className="hidden px-5 py-3 font-semibold lg:table-cell">
                  Updated
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.items.map((item) => (
                <tr key={item.id} className="group relative hover:bg-lavender-soft/50">
                  <td className="px-5 py-3.5">
                    <Link
                      to={item.id}
                      className="font-semibold text-ink group-hover:text-primary after:absolute after:inset-0"
                    >
                      {item.label}
                    </Link>
                    {item.subtitle && <p className="text-xs text-ink-secondary">{item.subtitle}</p>}
                    <div className="mt-1.5 sm:hidden">
                      <StatusBadge status={item.status} />
                    </div>
                  </td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="hidden px-5 py-3.5 text-ink-secondary md:table-cell">
                    {formatDate(item.lastVerifiedAt) ?? 'Never'}
                  </td>
                  <td className="hidden px-5 py-3.5 text-ink-secondary lg:table-cell">
                    {formatDate(item.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && (
        <Pagination
          page={page}
          pageCount={Math.max(1, Math.ceil(data.total / ADMIN_PAGE_SIZE))}
          onPageChange={(p) => set('page', p > 1 ? String(p) : null)}
        />
      )}
    </div>
  )
}
