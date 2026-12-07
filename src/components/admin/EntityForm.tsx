import { CheckCircle2, Lock, Save } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { entityFields } from '@/features/admin/entities'
import {
  slugify,
  toDbValues,
  toFormState,
  validateFormState,
  type FormState,
} from '@/features/admin/form-values'
import type { EntityConfig } from '@/features/admin/types'
import { FieldControl } from './FieldControl'

export interface EntityFormProps {
  config: EntityConfig
  row: Record<string, unknown> | null
  editable: boolean
  lockedReason?: string
  onSave: (values: Record<string, unknown>) => Promise<void>
  /** Told whenever the form gains or loses unsaved changes. */
  onDirtyChange?: (dirty: boolean) => void
}

export function EntityForm({
  config,
  row,
  editable,
  lockedReason,
  onSave,
  onDirtyChange,
}: EntityFormProps) {
  const fields = useMemo(() => entityFields(config), [config])
  const [values, setValues] = useState<FormState>(() => toFormState(fields, row))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const slugTouched = useRef(Boolean(row))

  function update(name: string, value: unknown) {
    setValues((prev) => {
      const next = { ...prev, [name]: value }
      // Keep the slug in step with the name until someone edits it by hand.
      for (const f of fields) {
        if (f.type === 'slug' && f.from === name && !slugTouched.current)
          next[f.name] = slugify(String(value))
        if (f.type === 'relation' && f.dependsOn === name && prev[name] !== value) next[f.name] = ''
      }
      if (fields.some((f) => f.type === 'slug' && f.name === name)) slugTouched.current = true
      return next
    })
    setErrors((e) => (e[name] ? { ...e, [name]: '' } : e))
    setSavedAt(null)
    onDirtyChange?.(true)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const fieldErrors = validateFormState(fields, values)
    const payload = toDbValues(fields, values)
    const crossErrors = config.validate?.(payload) ?? {}
    const all = { ...fieldErrors, ...crossErrors }
    setErrors(all)
    if (Object.values(all).some(Boolean)) {
      setSaveError('Please fix the highlighted fields.')
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      )
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSave(payload)
      setSavedAt(new Date())
      onDirtyChange?.(false)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Saving failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {!editable && lockedReason && (
        <p className="flex items-start gap-3 rounded-2xl border border-info/20 bg-info-soft px-4 py-3 text-sm text-info">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {lockedReason}
        </p>
      )}
      {config.sections.map((section) => (
        <fieldset
          key={section.title}
          className="min-w-0 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-6"
          disabled={!editable}
        >
          <legend className="sr-only">{section.title}</legend>
          <h2 className="text-base font-bold text-ink" aria-hidden="true">
            {section.title}
          </h2>
          {section.description && (
            <p className="mt-1 text-sm text-ink-secondary">{section.description}</p>
          )}
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {section.fields.map((field) => (
              <FieldControl
                key={field.name}
                field={field}
                value={values[field.name]}
                values={values}
                onChange={(v) => update(field.name, v)}
                error={errors[field.name] || undefined}
                disabled={!editable}
              />
            ))}
          </div>
        </fieldset>
      ))}

      {editable && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-lift backdrop-blur">
          <div aria-live="polite" className="text-sm">
            {saveError ? (
              <span role="alert" className="font-medium text-danger">
                {saveError}
              </span>
            ) : savedAt ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-success">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Saved
              </span>
            ) : (
              <span className="text-ink-secondary">
                Changes are saved as a draft until you submit for review.
              </span>
            )}
          </div>
          <Button type="submit" loading={saving}>
            {!saving && <Save aria-hidden="true" />}
            {row ? 'Save changes' : `Create ${config.singular}`}
          </Button>
        </div>
      )}
    </form>
  )
}
