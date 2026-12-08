import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink, SearchX, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChildCollectionEditor, JunctionEditor } from '@/components/admin/CollectionEditors'
import { EntityForm } from '@/components/admin/EntityForm'
import { HistoryPanel, WorkflowPanel } from '@/components/admin/WorkflowPanel'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { ENTITIES } from '@/features/admin/entities'
import { adminKeys, useRecord } from '@/features/admin/queries'
import type { EntityKey } from '@/features/admin/types'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'
import { deleteDraft, saveRecord } from '@/services/admin'
import type { VerificationStatus } from '@/types/catalog'

const PUBLIC_PATH: Record<EntityKey, (slug: string) => string> = {
  universities: paths.university,
  programmes: paths.programme,
  scholarships: paths.scholarship,
}

const LOCK_REASON: Partial<Record<VerificationStatus, string>> = {
  submitted:
    'This record is waiting for review, so it can’t be edited. A reviewer will verify or return it.',
  under_review: 'A reviewer is checking this record, so it can’t be edited right now.',
  verified:
    'Verified records are locked. To change anything, start a revision from the Verification panel.',
  needs_updating: 'This record was flagged for an update. Start a revision to edit it.',
  archived: 'Archived records are read only.',
}

export function RecordEditorPage({ entity }: { entity: EntityKey }) {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const config = ENTITIES[entity]
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { roles } = useAuth()
  const { data: row, isPending, error, refetch } = useRecord(entity, isNew ? undefined : id)
  const [deleting, setDeleting] = useState(false)
  const [dirty, setDirty] = useState(false)
  const listPath = `/admin/${entity}`

  if (!isNew && isPending)
    return <Skeleton className="mx-auto h-[32rem] max-w-6xl rounded-[1.25rem]" />
  if (!isNew && error) return <DataErrorState error={error} onRetry={() => void refetch()} />
  if (!isNew && !row)
    return (
      <EmptyState
        icon={SearchX}
        titleAs="h1"
        title="Record not found"
        description="It may have been deleted."
        action={
          <Button asChild variant="outline">
            <Link to={listPath}>Back to {config.plural}</Link>
          </Button>
        }
      />
    )

  const status = (row?.verification_status as VerificationStatus | undefined) ?? 'draft'
  const editable = isNew || status === 'draft' || status === 'rejected'
  const label = row ? String(row[config.labelField] ?? '') : `New ${config.singular}`

  async function save(values: Record<string, unknown>) {
    const savedId = await saveRecord(entity, isNew ? null : id!, values)
    await queryClient.invalidateQueries({ queryKey: adminKeys.all })
    if (isNew) navigate(`${listPath}/${savedId}`, { replace: true })
  }

  async function remove() {
    if (!window.confirm(`Delete this draft ${config.singular}? This cannot be undone.`)) return
    setDeleting(true)
    try {
      await deleteDraft(entity, id!)
      await queryClient.invalidateQueries({ queryKey: adminKeys.all })
      navigate(listPath, { replace: true })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Delete failed.')
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <title>{`${label} | Uniquest admin`}</title>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            to={listPath}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All {config.plural}
          </Link>
          <h1 className="mt-2 truncate text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {label || 'Untitled'}
          </h1>
        </div>
        <div className="flex gap-2">
          {row && (status === 'verified' || status === 'needs_updating') && (
            <Button asChild variant="outline" size="sm">
              <a
                href={PUBLIC_PATH[entity](String(row.slug))}
                target="_blank"
                rel="noopener noreferrer"
              >
                View public page
                <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          )}
          {row && hasRole(roles, 'admin') && status === 'draft' && !row.last_verified_at && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void remove()}
              loading={deleting}
              className="text-danger hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 aria-hidden="true" />
              Delete draft
            </Button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <EntityForm
            key={`${row?.id ?? 'new'}-${status}`}
            config={config}
            row={row ?? null}
            editable={editable}
            lockedReason={LOCK_REASON[status]}
            onSave={save}
            onDirtyChange={setDirty}
          />
          {row &&
            config.children?.map((c) => (
              <ChildCollectionEditor
                key={c.table}
                collection={c}
                parentId={String(row.id)}
                editable={editable}
              />
            ))}
          {row &&
            config.junctions
              ?.filter((j) => !j.hiddenWhen || !row[j.hiddenWhen])
              .map((j) => (
                <JunctionEditor
                  key={j.table}
                  junction={j}
                  parentId={String(row.id)}
                  editable={editable}
                />
              ))}
          {isNew && (config.children?.length || config.junctions?.length) ? (
            <p className="rounded-2xl border border-dashed border-line bg-white px-5 py-4 text-sm text-ink-secondary">
              Save the {config.singular} first, then you can add{' '}
              {[
                ...(config.children ?? []).map((c) => c.title.toLowerCase()),
                ...(config.junctions ?? []).map((j) => j.title.toLowerCase()),
              ]
                .slice(0, 3)
                .join(', ')}{' '}
              and more.
            </p>
          ) : null}
        </div>

        {row && (
          <aside aria-label="Review and history" className="flex flex-col gap-6 lg:sticky lg:top-6">
            <WorkflowPanel entity={entity} id={String(row.id)} row={row} unsavedChanges={dirty} />
            <HistoryPanel entity={entity} id={String(row.id)} />
          </aside>
        )}
      </div>
    </div>
  )
}
