import { Clock3, History, MessageSquareWarning, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { Textarea } from '@/components/ui/input'
import { useRecordHistory, useTransition } from '@/features/admin/queries'
import type { EntityKey } from '@/features/admin/types'
import { workflowOptions, type ActionSpec } from '@/features/admin/workflow'
import { useAuth } from '@/features/authentication/auth-context'
import type { VerificationStatus } from '@/types/catalog'
import { formatDate } from '@/utils/format'
import { StatusBadge } from './StatusBadge'

export interface WorkflowPanelProps {
  entity: EntityKey
  id: string
  row: Record<string, unknown>
  /** The form has edits that are not saved yet. */
  unsavedChanges?: boolean
}

const toneVariant = {
  primary: 'primary',
  secondary: 'outline',
  danger: 'danger',
  quiet: 'ghost',
} as const

export function WorkflowPanel({ entity, id, row, unsavedChanges = false }: WorkflowPanelProps) {
  const { user, roles } = useAuth()
  const status = row.verification_status as VerificationStatus
  const options = workflowOptions({
    status,
    roles,
    userId: user?.id ?? null,
    submittedBy: (row.submitted_by as string | null) ?? null,
    updatedBy: (row.updated_by as string | null) ?? null,
  })
  const transition = useTransition(entity, id)
  const [pending, setPending] = useState<ActionSpec | null>(null)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function run(spec: ActionSpec, withNotes?: string) {
    setError(null)
    try {
      await transition.mutateAsync({ to: spec.to, notes: withNotes })
      setPending(null)
      setNotes('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That action failed.')
    }
  }

  function start(spec: ActionSpec) {
    if (spec.needsNotes || spec.confirm) {
      setPending(spec)
      setNotes('')
      setError(null)
      return
    }
    void run(spec)
  }

  return (
    <section
      aria-labelledby="workflow-title"
      className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="workflow-title" className="text-base font-bold text-ink">
          Verification
        </h2>
        <StatusBadge status={status} size="md" />
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2 text-sm">
        {row.submitted_at ? (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-secondary">Submitted</dt>
            <dd className="text-ink">{formatDate(String(row.submitted_at))}</dd>
          </div>
        ) : null}
        {row.last_verified_at ? (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-secondary">Last verified</dt>
            <dd className="text-ink">{formatDate(String(row.last_verified_at))}</dd>
          </div>
        ) : null}
        {!row.source_id && (
          <div className="mt-1 flex items-start gap-2 rounded-xl bg-warning-soft px-3 py-2 text-warning">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>Add an official source before this can be verified.</span>
          </div>
        )}
      </dl>

      {row.review_notes ? (
        <div className="mt-4 rounded-xl border border-warning/20 bg-warning-soft/60 px-4 py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-warning uppercase">
            <MessageSquareWarning className="size-3.5" aria-hidden="true" />
            Reviewer notes
          </p>
          <p className="mt-1 text-sm text-ink">{String(row.review_notes)}</p>
        </div>
      ) : null}

      {options.reviewBlockedReason && (
        <p className="mt-4 flex items-start gap-2 text-sm text-ink-secondary">
          <Clock3 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {options.reviewBlockedReason}
        </p>
      )}

      {unsavedChanges && options.actions.length > 0 && (
        <p className="mt-4 rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">
          Save your changes first. Unsaved edits are not submitted.
        </p>
      )}

      {pending ? (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold text-ink">{pending.label}</p>
          {pending.confirm && <p className="text-sm text-ink-secondary">{pending.confirm}</p>}
          {pending.needsNotes && (
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Explain what needs to change"
              aria-label="Notes for the editor"
              rows={3}
              maxLength={1000}
            />
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={toneVariant[pending.tone]}
              loading={transition.isPending}
              disabled={pending.needsNotes && !notes.trim()}
              onClick={() => void run(pending, pending.needsNotes ? notes : undefined)}
            >
              Confirm
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        options.actions.length > 0 && (
          <div className="mt-5 flex flex-col gap-2">
            {options.actions.map((a) => (
              <Button
                key={a.action}
                variant={toneVariant[a.tone]}
                onClick={() => start(a)}
                loading={transition.isPending && !pending}
                disabled={unsavedChanges}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </section>
  )
}

export function HistoryPanel({ entity, id }: { entity: EntityKey; id: string }) {
  const { data, isPending } = useRecordHistory(entity, id)
  return (
    <section
      aria-labelledby="history-title"
      className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft"
    >
      <h2 id="history-title" className="flex items-center gap-2 text-base font-bold text-ink">
        <History className="size-4 text-primary" aria-hidden="true" />
        History
      </h2>
      {isPending ? (
        <Skeleton className="mt-4 h-24" />
      ) : data?.length ? (
        <ol className="mt-4 flex flex-col gap-4 border-l-2 border-lavender pl-4">
          {data.slice(0, 30).map((h, i) => (
            <li key={i} className="relative">
              <span
                aria-hidden="true"
                className={`absolute top-1.5 -left-[1.36rem] size-2.5 rounded-full ring-4 ring-white ${h.kind === 'status' ? 'bg-primary' : 'bg-ink-muted'}`}
              />
              <p className="text-sm font-semibold text-ink capitalize">{h.title}</p>
              {h.detail && <p className="text-xs break-words text-ink-secondary">{h.detail}</p>}
              <p className="mt-0.5 text-xs text-ink-secondary">
                {h.actor} ·{' '}
                {new Date(h.at).toLocaleString('en-GB', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-sm text-ink-secondary">No history yet.</p>
      )}
    </section>
  )
}
