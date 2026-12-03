import { BookOpen, Building2, FileCheck2, HandCoins } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useVerificationQueue } from '@/features/admin/queries'
import type { EntityKey } from '@/features/admin/types'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import { formatDate } from '@/utils/format'

const ICON: Record<EntityKey, typeof Building2> = {
  universities: Building2,
  programmes: BookOpen,
  scholarships: HandCoins,
}
const NOUN: Record<EntityKey, string> = {
  universities: 'University',
  programmes: 'Programme',
  scholarships: 'Scholarship',
}

export default function VerificationQueuePage() {
  const { data, isPending, error, refetch } = useVerificationQueue()
  const { roles } = useAuth()
  const reviewer = hasRole(roles, 'reviewer')

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <title>Verification queue | Uniquest admin</title>
      <header>
        <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
          Verification
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Review queue</h1>
        <p className="mt-1 max-w-2xl text-ink-secondary">
          Submitted records, oldest first. Check each one against its official source before
          verifying. You can’t review records you submitted or last edited.
        </p>
        {!reviewer && (
          <p className="mt-3 rounded-xl bg-info-soft px-4 py-3 text-sm text-info">
            You can see the queue, but only reviewers and administrators can verify or reject
            records.
          </p>
        )}
      </header>

      {isPending ? (
        <Skeleton className="h-80 rounded-[1.25rem]" />
      ) : error ? (
        <DataErrorState error={error} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Nothing waiting for review"
          description="New submissions will appear here."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {data.map((item) => {
            const Icon = ICON[item.entity]
            return (
              <li key={`${item.entity}-${item.id}`}>
                <Link
                  to={`/admin/${item.entity}/${item.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift sm:px-5"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lavender text-primary">
                    <Icon className="size-[1.1rem]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{item.label}</p>
                    <p className="truncate text-xs text-ink-secondary">
                      {NOUN[item.entity]}
                      {item.subtitle && ` · ${item.subtitle}`}
                    </p>
                  </div>
                  <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                    <StatusBadge status={item.status} />
                    <span className="text-xs text-ink-secondary">
                      {item.submittedAt ? `Submitted ${formatDate(item.submittedAt)}` : 'Imported'}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
