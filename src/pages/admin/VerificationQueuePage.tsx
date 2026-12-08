import { BookOpen, Building2, FileCheck2, HandCoins } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Button } from '@/components/ui/button'
import { Checkbox, ChipToggle } from '@/components/ui/choice'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useBulkVerify, useVerificationQueue } from '@/features/admin/queries'
import type { EntityKey } from '@/features/admin/types'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import type { QueueItem } from '@/services/admin'
import { formatDate, pluralize } from '@/utils/format'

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
const PLURAL: Record<EntityKey, string> = {
  universities: 'Universities',
  programmes: 'Programmes',
  scholarships: 'Scholarships',
}
const KINDS = Object.keys(NOUN) as EntityKey[]
const keyOf = (i: QueueItem) => `${i.entity}-${i.id}`

/** Publish many records at once. Each one still goes through the full workflow rules. */
function BulkActions({ selected, onDone }: { selected: readonly QueueItem[]; onDone: () => void }) {
  const bulk = useBulkVerify()
  const [done, setDone] = useState(0)
  const result = bulk.data

  function publish() {
    const question = `Publish ${pluralize(selected.length, 'record')}? They appear on the site straight away, marked as verified today by you.`
    if (!window.confirm(question)) return
    setDone(0)
    bulk.mutate(
      // A programme is only visible once its university is.
      {
        items: [...selected].sort((a, b) => KINDS.indexOf(a.entity) - KINDS.indexOf(b.entity)),
        onProgress: setDone,
      },
      { onSuccess: onDone },
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" disabled={!selected.length} loading={bulk.isPending} onClick={publish}>
          Publish selected ({selected.length})
        </Button>
        <span role="status" className="text-sm text-ink-secondary">
          {bulk.isPending
            ? `${done} done`
            : result && `${pluralize(result.published, 'record')} published.`}
        </span>
      </div>
      {result && result.failed.length > 0 && (
        <div role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          <p className="font-semibold">
            {pluralize(result.failed.length, 'record')} not published:
          </p>
          <ul className="mt-1">
            {result.failed.slice(0, 10).map((f) => (
              <li key={f.label}>
                {f.label}: {f.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function VerificationQueuePage() {
  const { data, isPending, error, refetch } = useVerificationQueue()
  const { roles } = useAuth()
  const reviewer = hasRole(roles, 'reviewer')
  const [kind, setKind] = useState<EntityKey | null>(null)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())

  const items = data ?? []
  const shown = items.filter((i) => !kind || i.entity === kind)
  const selected = items.filter((i) => picked.has(keyOf(i)))
  const allShown = shown.length > 0 && shown.every((i) => picked.has(keyOf(i)))
  const toggle = (list: readonly QueueItem[], on: boolean) =>
    setPicked((before) => {
      const next = new Set(before)
      for (const i of list) {
        if (on) next.add(keyOf(i))
        else next.delete(keyOf(i))
      }
      return next
    })

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <title>Verification queue | Uniquest admin</title>
      <header>
        <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
          Verification
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Review queue</h1>
        <p className="mt-1 max-w-2xl text-ink-secondary">
          Submitted records, oldest first. Open one to compare it with its official source. You
          can’t review records you submitted or last edited.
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
      ) : (
        <>
          {reviewer && (
            // Stays after the last record is gone, so the outcome can still be read.
            <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 shadow-soft empty:hidden sm:p-5">
              {items.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
                    <ChipToggle pressed={!kind} onPressedChange={() => setKind(null)}>
                      All {items.length}
                    </ChipToggle>
                    {KINDS.filter((k) => items.some((i) => i.entity === k)).map((k) => (
                      <ChipToggle key={k} pressed={kind === k} onPressedChange={() => setKind(k)}>
                        {PLURAL[k]} {items.filter((i) => i.entity === k).length}
                      </ChipToggle>
                    ))}
                  </div>
                  <Checkbox
                    label={`Select all ${shown.length} shown`}
                    checked={allShown}
                    onChange={(e) => toggle(shown, e.target.checked)}
                  />
                </div>
              )}
              <BulkActions selected={selected} onDone={() => setPicked(new Set())} />
            </div>
          )}
          {items.length === 0 ? (
            <EmptyState
              icon={FileCheck2}
              titleAs="h2"
              title="Nothing waiting for review"
              description="New submissions will appear here."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {shown.map((item) => {
                const Icon = ICON[item.entity]
                return (
                  <li key={keyOf(item)} className="flex items-center gap-3">
                    {reviewer && (
                      <Checkbox
                        label={<span className="sr-only">Select {item.label}</span>}
                        className="gap-0"
                        checked={picked.has(keyOf(item))}
                        onChange={(e) => toggle([item], e.target.checked)}
                      />
                    )}
                    <Link
                      to={`/admin/${item.entity}/${item.id}`}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift sm:px-5"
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
                          {item.submittedAt
                            ? `Submitted ${formatDate(item.submittedAt)}`
                            : 'Imported'}
                        </span>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
