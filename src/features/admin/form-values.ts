import type { FieldDef } from './types'

/**
 * Conversion between database rows and form state, plus validation.
 * Pure functions: unit-tested in tests/unit/admin-forms.test.ts.
 *
 * Form state keeps text inputs as strings, booleans as booleans, tri-state
 * values as 'yes' | 'no' | '' and tags as string arrays.
 */

export type FormState = Record<string, unknown>

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/** Database row → initial form values. */
export function toFormState(
  fields: readonly FieldDef[],
  row: Record<string, unknown> | null,
): FormState {
  const state: FormState = {}
  for (const f of fields) {
    const v = row?.[f.name]
    switch (f.type) {
      case 'boolean':
        state[f.name] = Boolean(v)
        break
      case 'tristate':
        state[f.name] = v === true ? 'yes' : v === false ? 'no' : ''
        break
      case 'tags':
        state[f.name] = Array.isArray(v) ? v.map(String) : []
        break
      case 'date':
        state[f.name] = typeof v === 'string' ? v.slice(0, 10) : ''
        break
      default:
        state[f.name] = v === null || v === undefined ? '' : String(v)
    }
  }
  return state
}

/** Validate form values. Returns a map of field name → message (empty when valid). */
export function validateFormState(
  fields: readonly FieldDef[],
  state: FormState,
): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of fields) {
    const raw = state[f.name]
    const text = typeof raw === 'string' ? raw.trim() : ''
    const empty =
      f.type === 'tags'
        ? !(Array.isArray(raw) && raw.length)
        : f.type === 'boolean'
          ? false
          : text === ''

    if (empty) {
      if (f.required) errors[f.name] = `${f.label} is required`
      continue
    }

    switch (f.type) {
      case 'text':
      case 'textarea':
        if (f.maxLength && text.length > f.maxLength)
          errors[f.name] = `Keep this under ${f.maxLength} characters`
        else if (f.type === 'text' && f.pattern && !f.pattern.test(text))
          errors[f.name] = f.patternMessage ?? 'This format is not valid'
        break
      case 'url':
        if (!URL_RE.test(text)) errors[f.name] = 'Enter a full web address starting with https://'
        break
      case 'slug':
        if (!SLUG_RE.test(text))
          errors[f.name] = 'Use lowercase letters, numbers and single hyphens'
        break
      case 'integer': {
        const n = Number(text)
        if (!Number.isInteger(n)) errors[f.name] = 'Enter a whole number'
        else if (f.min !== undefined && n < f.min) errors[f.name] = `Must be at least ${f.min}`
        else if (f.max !== undefined && n > f.max) errors[f.name] = `Must be at most ${f.max}`
        break
      }
      case 'number': {
        const n = Number(text)
        if (!Number.isFinite(n)) errors[f.name] = 'Enter a number'
        else if (f.min !== undefined && n < f.min) errors[f.name] = `Must be at least ${f.min}`
        else if (f.max !== undefined && n > f.max) errors[f.name] = `Must be at most ${f.max}`
        break
      }
      case 'date':
        if (!DATE_RE.test(text) || Number.isNaN(Date.parse(text)))
          errors[f.name] = 'Enter a valid date'
        break
      case 'select':
        if (!f.options.some((o) => o.value === text)) errors[f.name] = 'Choose one of the options'
        break
      default:
        break
    }
  }
  return errors
}

/** Form values → database payload (empty optional values become null). */
export function toDbValues(fields: readonly FieldDef[], state: FormState): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    const raw = state[f.name]
    const text = typeof raw === 'string' ? raw.trim() : ''
    switch (f.type) {
      case 'boolean':
        out[f.name] = Boolean(raw)
        break
      case 'tristate':
        out[f.name] = raw === 'yes' ? true : raw === 'no' ? false : null
        break
      case 'tags':
        out[f.name] = Array.isArray(raw) ? raw.map((t) => String(t).trim()).filter(Boolean) : []
        break
      case 'integer':
      case 'number':
        out[f.name] = text === '' ? null : Number(text)
        break
      default:
        out[f.name] = text === '' ? null : text
    }
  }
  return out
}
