import { DatabaseZap, RotateCcw, SearchX, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { clearFilters, countActiveFilters } from '@/features/discovery/filters'
import { CatalogError } from '@/services/errors'

export function CardGridSkeleton({
  count = 6,
  variant = 'card',
}: {
  count?: number
  variant?: 'card' | 'compact'
}) {
  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li
          key={i}
          className="overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft"
        >
          {variant === 'card' && <Skeleton className="aspect-[16/8] rounded-none" />}
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-2 h-16" />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Explains data problems honestly, with a retry where retrying can help. */
export function DataErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (
    error instanceof CatalogError &&
    (error.kind === 'not_set_up' || error.kind === 'not_configured')
  ) {
    return (
      <EmptyState
        icon={DatabaseZap}
        title="The catalogue isn’t connected yet"
        description={
          error.message +
          ' Once the database is set up, verified records will appear here automatically.'
        }
      />
    )
  }
  return (
    <ErrorState
      description={error instanceof Error ? error.message : undefined}
      action={
        onRetry && (
          <Button onClick={onRetry}>
            <RotateCcw aria-hidden="true" />
            Try again
          </Button>
        )
      }
    />
  )
}

/** "No results" that adapts to whether filters are active. */
export function NoResults({
  noun,
  icon = SearchX,
  extra,
}: {
  noun: string
  icon?: LucideIcon
  extra?: ReactNode
}) {
  const [params, setParams] = useSearchParams()
  const filtered = countActiveFilters(params) > 0 || Boolean(params.get('q'))
  return (
    <EmptyState
      icon={icon}
      title={filtered ? `No ${noun} match your search` : `No ${noun} published yet`}
      description={
        filtered
          ? 'Try removing a filter or searching for something broader.'
          : `We only publish ${noun} after their details have been checked against official sources. New records are being added.`
      }
      action={
        filtered ? (
          <>
            <Button
              variant="outline"
              onClick={() => setParams(clearFilters(new URLSearchParams()))}
            >
              Clear search and filters
            </Button>
            {extra}
          </>
        ) : (
          extra
        )
      }
    />
  )
}
