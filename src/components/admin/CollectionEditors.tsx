import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/choice'
import { Skeleton } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import {
  toDbValues,
  toFormState,
  validateFormState,
  type FormState,
} from '@/features/admin/form-values'
import { adminKeys, useChildren, useJunction, useOptions } from '@/features/admin/queries'
import type {
  ChildCollection,
  JunctionCollection,
  OptionSource,
  SelectOption,
} from '@/features/admin/types'
import { listNationalities } from '@/lib/flags'
import { deleteChild, saveChild, setJunction } from '@/services/admin'
import { FieldControl } from './FieldControl'

const NATIONALITY_OPTIONS: SelectOption[] = listNationalities().map((n) => ({
  value: n.iso2,
  label: n.name,
}))

function Panel({
  title,
  description,
  children,
  action,
}: {
  title: string
  description?: string
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {description && <p className="mt-1 text-sm text-ink-secondary">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function ChildRowForm({
  collection,
  parentId,
  row,
  onDone,
}: {
  collection: ChildCollection
  parentId: string
  row: Record<string, unknown> | null
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState<FormState>(() => toFormState(collection.fields, row))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    const fieldErrors = {
      ...collection.validate?.(toDbValues(collection.fields, values)),
      ...validateFormState(collection.fields, values),
    }
    setErrors(fieldErrors)
    if (Object.keys(fieldErrors).length) return
    setSaving(true)
    setError(null)
    try {
      await saveChild(collection.table, row ? String(row.id) : null, {
        ...toDbValues(collection.fields, values),
        [collection.foreignKey]: parentId,
      })
      await queryClient.invalidateQueries({
        queryKey: adminKeys.children(collection.table, parentId),
      })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="rounded-2xl border border-primary/25 bg-lavender-soft/40 p-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {collection.fields.map((f) => (
          <FieldControl
            key={f.name}
            field={f}
            value={values[f.name]}
            values={values}
            onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))}
            error={errors[f.name]}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Button type="submit" size="sm" loading={saving}>
          {row ? 'Save' : 'Add'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** One-to-many rows edited inside their parent record. */
export function ChildCollectionEditor({
  collection,
  parentId,
  editable,
}: {
  collection: ChildCollection
  parentId: string
  editable: boolean
}) {
  const queryClient = useQueryClient()
  const { data: rows, isPending } = useChildren(
    collection.table,
    collection.foreignKey,
    parentId,
    collection.orderBy,
  )
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const sources = useMemo(
    () =>
      [
        ...new Set(collection.fields.flatMap((f) => (f.type === 'relation' ? [f.source] : []))),
      ] as OptionSource[],
    [collection.fields],
  )
  const currencyOptions = useOptions('currencies', sources.includes('currencies'))
  const lookup = (source: OptionSource, id: unknown) =>
    (source === 'currencies' ? currencyOptions.data : [])?.find((o) => o.value === id)?.label ??
    String(id ?? '')

  async function remove(id: string) {
    if (!window.confirm('Delete this entry?')) return
    try {
      await deleteChild(collection.table, id)
      await queryClient.invalidateQueries({
        queryKey: adminKeys.children(collection.table, parentId),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.')
    }
  }

  return (
    <Panel
      title={collection.title}
      description={collection.description}
      action={
        editable && editing !== 'new' ? (
          <Button size="sm" variant="secondary" onClick={() => setEditing('new')}>
            <Plus aria-hidden="true" />
            Add
          </Button>
        ) : undefined
      }
    >
      {error && (
        <p role="alert" className="mb-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {isPending ? (
        <Skeleton className="h-14" />
      ) : (
        <ul className="flex flex-col gap-2">
          {editing === 'new' && (
            <li>
              <ChildRowForm
                collection={collection}
                parentId={parentId}
                row={null}
                onDone={() => setEditing(null)}
              />
            </li>
          )}
          {rows?.map((row) =>
            editing === row.id ? (
              <li key={String(row.id)}>
                <ChildRowForm
                  collection={collection}
                  parentId={parentId}
                  row={row}
                  onDone={() => setEditing(null)}
                />
              </li>
            ) : (
              <li
                key={String(row.id)}
                className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {collection.summary(row, lookup).title}
                  </p>
                  {collection.summary(row, lookup).detail && (
                    <p className="truncate text-xs text-ink-secondary">
                      {collection.summary(row, lookup).detail}
                    </p>
                  )}
                </div>
                {editable && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Edit"
                      onClick={() => setEditing(String(row.id))}
                    >
                      <Pencil aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Delete"
                      onClick={() => void remove(String(row.id))}
                      className="hover:text-danger"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </li>
            ),
          )}
          {!rows?.length && editing !== 'new' && (
            <li className="text-sm text-ink-secondary italic">Nothing recorded yet.</li>
          )}
        </ul>
      )}
    </Panel>
  )
}

/** Many-to-many links edited as a set of choices. */
export function JunctionEditor({
  junction,
  parentId,
  editable,
}: {
  junction: JunctionCollection
  parentId: string
  editable: boolean
}) {
  const queryClient = useQueryClient()
  const { data: current, isPending } = useJunction(
    junction.table,
    junction.foreignKey,
    junction.valueKey,
    parentId,
  )
  const optionsQuery = useOptions(
    junction.options === 'nationalities' ? 'countries' : junction.options,
    junction.options !== 'nationalities',
  )
  const options =
    junction.options === 'nationalities' ? NATIONALITY_OPTIONS : (optionsQuery.data ?? [])
  const [selected, setSelected] = useState<string[] | null>(null)
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const value = selected ?? current ?? []
  const many = options.length > 24
  const visible =
    many && q.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30)
      : many
        ? []
        : options
  const dirty =
    selected !== null &&
    JSON.stringify([...selected].sort()) !== JSON.stringify([...(current ?? [])].sort())

  async function save() {
    setSaving(true)
    setMessage(null)
    try {
      await setJunction(junction.table, junction.foreignKey, junction.valueKey, parentId, value)
      await queryClient.invalidateQueries({
        queryKey: adminKeys.junction(junction.table, parentId),
      })
      setSelected(null)
      setMessage({ ok: true, text: 'Saved' })
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Saving failed.' })
    } finally {
      setSaving(false)
    }
  }

  const toggle = (v: string, on: boolean) =>
    setSelected(on ? [...value, v] : value.filter((x) => x !== v))
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v

  return (
    <Panel title={junction.title} description={junction.description}>
      {isPending ? (
        <Skeleton className="h-14" />
      ) : (
        <div className="flex flex-col gap-3">
          {many && (
            <>
              <ul className="flex flex-wrap gap-1.5">
                {value.map((v) => (
                  <li
                    key={v}
                    className="inline-flex items-center gap-1 rounded-lg bg-lavender px-2.5 py-1 text-sm font-medium text-primary"
                  >
                    {labelOf(v)}
                    {editable && (
                      <button
                        type="button"
                        aria-label={`Remove ${labelOf(v)}`}
                        onClick={() => toggle(v, false)}
                      >
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
                {!value.length && (
                  <li className="text-sm text-ink-secondary italic">None selected.</li>
                )}
              </ul>
              {editable && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={`Search ${junction.title.toLowerCase()}`}
                    aria-label={`Search ${junction.title}`}
                    className="h-10 pl-9"
                  />
                </div>
              )}
            </>
          )}
          {(!many || q.trim()) && editable && (
            <div className="grid max-h-64 grid-cols-1 gap-x-6 overflow-y-auto sm:grid-cols-2">
              {visible.map((o) => (
                <Checkbox
                  key={o.value}
                  label={o.label}
                  checked={value.includes(o.value)}
                  onChange={(e) => toggle(o.value, e.target.checked)}
                />
              ))}
            </div>
          )}
          {!many && !editable && (
            <p className="text-sm text-ink">
              {value.length ? (
                value.map(labelOf).join(', ')
              ) : (
                <span className="text-ink-secondary italic">None selected.</span>
              )}
            </p>
          )}
          {editable && (
            <div className="flex items-center gap-3">
              <Button size="sm" onClick={() => void save()} loading={saving} disabled={!dirty}>
                Save {junction.title.toLowerCase()}
              </Button>
              {message && (
                <span
                  role={message.ok ? 'status' : 'alert'}
                  className={message.ok ? 'text-sm text-success' : 'text-sm text-danger'}
                >
                  {message.text}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Panel>
  )
}
