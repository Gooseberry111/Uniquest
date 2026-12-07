import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/choice'
import { Input } from '@/components/ui/input'
import { COMMON_DOCUMENTS, describeDays, daysUntil } from '@/features/workspace/labels'
import { useAddDocuments, useDeleteDocument, useUpdateDocument } from '@/features/workspace/queries'
import type { Application, ChecklistItem } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { formatDate } from '@/utils/format'

export function ChecklistProgress({ documents }: { documents: readonly ChecklistItem[] }) {
  const done = documents.filter((d) => d.done).length
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-lavender" aria-hidden="true">
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${documents.length ? (done / documents.length) * 100 : 0}%` }}
        />
      </div>
      <p className="shrink-0 text-xs font-medium text-ink-secondary">
        {done} of {documents.length} documents ready
      </p>
    </div>
  )
}

function Item({ item }: { item: ChecklistItem }) {
  const update = useUpdateDocument()
  const remove = useDeleteDocument()
  // Shows the new state at once, until the saved one has been reloaded.
  const [ticked, setTicked] = useState<boolean | null>(null)
  const done = ticked ?? item.done
  const error = update.error ?? remove.error
  const days = item.dueOn ? daysUntil(item.dueOn) : null
  return (
    <li className="border-b border-line py-2 last:border-0">
      <div className="flex items-center gap-2">
        <Checkbox
          label={
            <span className={cn('break-words', done && 'text-ink-secondary line-through')}>
              {item.title}
            </span>
          }
          description={
            item.dueOn && !done ? (
              <span className={cn(days! <= 3 && 'font-medium text-warning')}>
                {formatDate(item.dueOn)}, {describeDays(days!).toLowerCase()}
              </span>
            ) : undefined
          }
          className="min-w-0 flex-1"
          checked={done}
          disabled={remove.isPending}
          onChange={(e) => {
            setTicked(e.target.checked)
            update.mutate(
              { id: item.id, change: { done: e.target.checked } },
              { onSettled: () => setTicked(null) },
            )
          }}
        />
        {!done && (
          <label className="relative shrink-0">
            <span className="sr-only">Prepare {item.title} by</span>
            <input
              type="date"
              min="2020-01-01"
              max="2100-12-31"
              defaultValue={item.dueOn ?? ''}
              // Saved on leaving the field, so typing a year doesn't save half of it.
              onBlur={(e) => {
                const dueOn = e.target.value || null
                if (dueOn !== item.dueOn && e.target.validity.valid)
                  update.mutate({ id: item.id, change: { title: item.title, dueOn } })
              }}
              className="h-9 w-[8.5rem] rounded-lg border border-line bg-white px-2 text-sm text-ink-secondary hover:border-primary/30"
            />
          </label>
        )}
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Remove ${item.title}`}
          disabled={remove.isPending}
          className="hover:text-danger"
          onClick={() => remove.mutate(item.id)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {error && (
        <p role="alert" className="pb-1 text-sm font-medium text-danger">
          {error.message}
        </p>
      )}
    </li>
  )
}

/** The documents an application needs, and by when. */
export function Checklist({ application: a }: { application: Application }) {
  const add = useAddDocuments()
  const [text, setText] = useState('')
  const has = (title: string) =>
    a.documents.some((d) => d.title.toLowerCase() === title.toLowerCase())
  const suggestions = COMMON_DOCUMENTS.filter((t) => !has(t))
  const addOne = (title: string, then?: () => void) =>
    add.mutate(
      { applicationId: a.id, items: [{ title, dueOn: null }], from: a.documents.length + 1 },
      { onSuccess: then },
    )

  return (
    <div className="flex flex-col gap-5">
      {a.documents.length > 0 ? (
        <>
          <ChecklistProgress documents={a.documents} />
          <ul>
            {a.documents.map((d) => (
              // A saved date gives the field its new starting value.
              <Item key={`${d.id}-${d.dueOn}`} item={d} />
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-ink-secondary">
          Add each document you need. Give it a date, and we remind you to prepare it.
        </p>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const title = text.trim()
          if (title) addOne(title, () => setText(''))
        }}
      >
        <Input
          aria-label="New document"
          placeholder="Document name"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="outline" loading={add.isPending} disabled={!text.trim()}>
          Add
        </Button>
      </form>
      {add.error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {add.error.message}
        </p>
      )}
      {suggestions.length > 0 && (
        <div>
          <p className="text-[0.8125rem] text-ink-secondary">
            Often needed. The official page says what this programme asks for.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((t) => (
              <li key={t}>
                <button
                  type="button"
                  disabled={add.isPending}
                  onClick={() => addOne(t)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft disabled:opacity-50"
                >
                  <Plus className="size-3.5 text-primary" aria-hidden="true" />
                  {t}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
