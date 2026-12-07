import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Link2, Plus, Search, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/choice'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { adminKeys, useOptions } from '@/features/admin/queries'
import type { FieldDef, SelectOption } from '@/features/admin/types'
import { cn } from '@/lib/utils'
import { createCity, createSource, getSource, searchSources } from '@/services/admin'

export interface FieldControlProps {
  field: FieldDef
  value: unknown
  onChange: (value: unknown) => void
  error?: string
  disabled?: boolean
  /** The whole form's values, for dependent fields (city depends on country). */
  values: Record<string, unknown>
}

function groupOptions(options: readonly SelectOption[]) {
  const groups = new Map<string, SelectOption[]>()
  for (const o of options) {
    const key = o.group ?? ''
    groups.set(key, [...(groups.get(key) ?? []), o])
  }
  return groups
}

function OptionList({ options, groupBy }: { options: readonly SelectOption[]; groupBy: boolean }) {
  if (!groupBy) {
    return (
      <>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </>
    )
  }
  return (
    <>
      {[...groupOptions(options)].map(([group, items]) =>
        group ? (
          <optgroup key={group} label={group}>
            {items.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ) : (
          items.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))
        ),
      )}
    </>
  )
}

function RelationSelect({
  field,
  value,
  onChange,
  error,
  disabled,
  values,
}: FieldControlProps & { field: Extract<FieldDef, { type: 'relation' }> }) {
  const { data: options = [], isPending } = useOptions(field.source)
  const queryClient = useQueryClient()
  const parent = field.dependsOn ? String(values[field.dependsOn] ?? '') : null
  const visible = parent !== null ? options.filter((o) => o.group === parent) : options
  const [adding, setAdding] = useState(false)
  const [newCity, setNewCity] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const groupBy = field.source !== 'cities' && options.some((o) => o.group)

  async function addCity() {
    if (!parent || !newCity.trim()) return
    try {
      const created = await createCity(parent, newCity)
      await queryClient.invalidateQueries({ queryKey: adminKeys.options('cities') })
      onChange(created.value)
      setAdding(false)
      setNewCity('')
      setAddError(null)
    } catch (e) {
      setAddError(e instanceof Error ? e.message : 'Saving failed. Please try again.')
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Field
        label={field.label}
        hint={field.hint}
        error={error ?? addError ?? undefined}
        required={field.required}
      >
        <NativeSelect
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || isPending || (parent !== null && !parent)}
        >
          <option value="">
            {isPending
              ? 'Loading…'
              : parent === ''
                ? 'Choose a country first'
                : (field.placeholder ?? 'Not set')}
          </option>
          <OptionList options={visible} groupBy={groupBy} />
        </NativeSelect>
      </Field>
      {field.source === 'cities' &&
        parent &&
        !disabled &&
        (adding ? (
          <div className="flex gap-2">
            <Input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                void addCity()
              }}
              placeholder="City name"
              aria-label="New city name"
              className="h-10"
              maxLength={80}
            />
            <Button size="sm" onClick={() => void addCity()} disabled={!newCity.trim()}>
              Add
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 self-start text-sm font-semibold text-primary hover:underline"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add a city
          </button>
        ))}
    </div>
  )
}

function TagsInput({
  field,
  value,
  onChange,
  error,
  disabled,
}: FieldControlProps & { field: Extract<FieldDef, { type: 'tags' }> }) {
  return (
    <Field
      label={field.label}
      hint={field.hint ?? 'Type and press Enter, or pick a suggestion.'}
      error={error}
      required={field.required}
    >
      <TagsBox
        suggestions={field.suggestions}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </Field>
  )
}

/** Extra props (id, aria-*) come from <Field> and belong on the text input. */
function TagsBox({
  suggestions,
  value,
  onChange,
  disabled,
  ...inputProps
}: {
  suggestions: readonly string[]
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
  id?: string
}) {
  const tags = Array.isArray(value) ? (value as string[]) : []
  const [draft, setDraft] = useState('')
  const listId = useId()
  const add = (tag: string) => {
    const t = tag.trim()
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...tags, t])
    setDraft('')
  }
  return (
    <div
      className={cn(
        'flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white p-1.5 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/12',
        disabled && 'opacity-60',
      )}
    >
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-lg bg-lavender px-2.5 py-1 text-sm font-medium text-primary"
        >
          {t}
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(tags.filter((x) => x !== t))}
              aria-label={`Remove ${t}`}
              className="rounded hover:text-primary-deep"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </span>
      ))}
      <input
        {...inputProps}
        list={listId}
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add(draft)
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1))
          }
        }}
        onBlur={() => draft && add(draft)}
        className="h-8 min-w-32 flex-1 bg-transparent px-1.5 text-sm outline-none"
      />
      <datalist id={listId}>
        {suggestions
          .filter((s) => !tags.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  )
}

const SOURCE_TYPES = [
  { value: 'university_website', label: 'University website' },
  { value: 'government_portal', label: 'Government portal' },
  { value: 'scholarship_provider', label: 'Scholarship provider' },
  { value: 'immigration_authority', label: 'Immigration authority' },
  { value: 'api', label: 'Official API' },
  { value: 'other', label: 'Other official source' },
]

function SourcePicker({ field, value, onChange, error, disabled }: FieldControlProps) {
  const id = String(value ?? '')
  const { data: selected } = useQuery({
    queryKey: ['admin', 'source', id],
    queryFn: () => getSource(id),
    enabled: Boolean(id),
  })
  const [q, setQ] = useState('')
  const [searching, setSearching] = useState(false)
  const { data: results = [], isFetching } = useQuery({
    queryKey: ['admin', 'sources', q],
    queryFn: () => searchSources(q),
    enabled: searching,
  })
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ name: '', url: '', source_type: 'university_website' })
  const [createError, setCreateError] = useState<string | null>(null)

  async function create() {
    if (!draft.name.trim() || !/^https?:\/\/\S+$/i.test(draft.url.trim())) {
      setCreateError('Enter a name and a full https:// address.')
      return
    }
    try {
      const s = await createSource({
        name: draft.name.trim(),
        url: draft.url.trim(),
        source_type: draft.source_type,
      })
      onChange(s.id)
      setCreating(false)
      setSearching(false)
      setCreateError(null)
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Saving failed. Please try again.')
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
      <p className="text-sm font-medium text-ink">{field.label}</p>
      {field.hint && <p className="-mt-1 text-[0.8125rem] text-ink-secondary">{field.hint}</p>}

      {selected && !searching && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{selected.name}</p>
              <a
                href={selected.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 text-xs text-primary hover:underline"
              >
                <span className="truncate">{selected.url}</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
          {!disabled && (
            <Button size="sm" variant="outline" onClick={() => setSearching(true)}>
              Change
            </Button>
          )}
        </div>
      )}

      {(!selected || searching) && !disabled && !creating && (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-secondary"
              aria-hidden="true"
            />
            <Input
              value={q}
              onFocus={() => setSearching(true)}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              onChange={(e) => {
                setQ(e.target.value)
                setSearching(true)
              }}
              placeholder="Search sources by name or URL"
              aria-label="Search sources"
              className="h-10 pl-9"
            />
          </div>
          {searching && (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {isFetching && <li className="px-2 py-1.5 text-sm text-ink-secondary">Searching…</li>}
              {!isFetching && results.length === 0 && (
                <li className="px-2 py-1.5 text-sm text-ink-secondary">No matching sources.</li>
              )}
              {results.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(s.id)
                      setSearching(false)
                    }}
                    className="flex w-full flex-col items-start rounded-lg px-2 py-1.5 text-left hover:bg-lavender-soft"
                  >
                    <span className="text-sm font-medium text-ink">{s.name}</span>
                    <span className="max-w-full truncate text-xs text-ink-secondary">{s.url}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" />
              Add a new source
            </Button>
            {searching && selected && (
              <Button size="sm" variant="ghost" onClick={() => setSearching(false)}>
                Cancel
              </Button>
            )}
          </div>
        </div>
      )}

      {creating && (
        <div
          className="grid grid-cols-1 gap-3 rounded-xl border border-primary/25 bg-lavender-soft/50 p-4 sm:grid-cols-2"
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
            e.preventDefault()
            void create()
          }}
        >
          <Field label="Source name" required>
            <Input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. TUM admissions page"
            />
          </Field>
          <Field label="Type">
            <NativeSelect
              value={draft.source_type}
              onChange={(e) => setDraft({ ...draft, source_type: e.target.value })}
            >
              {SOURCE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field
            label="Official web address"
            required
            className="sm:col-span-2"
            error={createError ?? undefined}
          >
            <Input
              type="url"
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
              placeholder="https://"
            />
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button size="sm" onClick={() => void create()}>
              Save source
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {!selected && disabled && (
        <p className="text-sm text-ink-secondary italic">No source recorded.</p>
      )}
      {error && (
        <p role="alert" className="text-[0.8125rem] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Renders the right input for a field definition. */
export function FieldControl(props: FieldControlProps) {
  const { field, value, onChange, error, disabled } = props
  const wide = field.wide ? 'sm:col-span-2' : undefined
  const str = String(value ?? '')

  switch (field.type) {
    case 'relation':
      return (
        <div className={wide}>
          <RelationSelect {...props} field={field} />
        </div>
      )
    case 'tags':
      return (
        <div className={wide}>
          <TagsInput {...props} field={field} />
        </div>
      )
    case 'source':
      return <SourcePicker {...props} />
    case 'boolean':
      return (
        <div className={cn('flex items-end pb-1', wide)}>
          <Checkbox
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            label={field.label}
            description={'description' in field ? field.description : undefined}
          />
        </div>
      )
    case 'tristate':
      return (
        <Field label={field.label} hint={field.hint} error={error} className={wide}>
          <NativeSelect value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
            <option value="">Not known</option>
            <option value="yes">{field.yes ?? 'Yes'}</option>
            <option value="no">{field.no ?? 'No'}</option>
          </NativeSelect>
        </Field>
      )
    case 'select':
      return (
        <Field
          label={field.label}
          hint={field.hint}
          error={error}
          required={field.required}
          className={wide}
        >
          <NativeSelect value={str} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
            <option value="">{field.placeholder ?? 'Choose…'}</option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )
    case 'textarea':
      return (
        <Field
          label={field.label}
          hint={field.hint}
          error={error}
          required={field.required}
          className={wide}
        >
          <Textarea
            value={str}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            rows={field.rows ?? 3}
            maxLength={field.maxLength}
          />
        </Field>
      )
    default: {
      const inputType =
        field.type === 'url'
          ? 'url'
          : field.type === 'date'
            ? 'date'
            : field.type === 'integer' || field.type === 'number'
              ? 'number'
              : 'text'
      return (
        <Field
          label={field.label}
          hint={field.hint}
          error={error}
          required={field.required}
          className={wide}
        >
          <Input
            type={inputType}
            value={str}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            inputMode={
              field.type === 'integer' ? 'numeric' : field.type === 'number' ? 'decimal' : undefined
            }
            step={
              field.type === 'number'
                ? (field.step ?? 'any')
                : field.type === 'integer'
                  ? 1
                  : undefined
            }
            placeholder={
              field.type === 'text'
                ? field.placeholder
                : field.type === 'url'
                  ? 'https://'
                  : undefined
            }
            maxLength={field.type === 'text' ? field.maxLength : undefined}
          />
        </Field>
      )
    }
  }
}
