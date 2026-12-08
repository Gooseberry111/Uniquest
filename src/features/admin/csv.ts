import { entityFields } from './entities'
import { slugify, toDbValues, toFormState, validateFormState, type FormState } from './form-values'
import type { EntityConfig, FieldDef, OptionSource, SelectOption } from './types'

/**
 * CSV import and export of catalogue records. Pure functions: unit-tested in
 * tests/unit/admin-csv.test.ts.
 *
 * A file uses the same labels as the editing form ("Official name", "Country"),
 * names instead of ids, yes or no for switches, and "; " between list items.
 * Imported rows become drafts, so they go through review like any other record.
 */

export const SOURCE_URL = 'Official source URL'
export const SOURCE_NAME = 'Official source name'
/** Written on export for reference, ignored on import. */
const EXPORT_ONLY = ['Status', 'Last verified'] as const

export const MAX_IMPORT_ROWS = 500

// CSV text ---------------------------------------------------------------------------------

/** RFC 4180 CSV, also accepting semicolons (Excel in many countries) and a BOM. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, '')
  const firstLine = body.slice(0, body.search(/\r?\n|$/))
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && body[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  // Blank lines carry nothing.
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/**
 * A value spreadsheet programs could run as a formula is written with a leading
 * apostrophe, which they show as plain text. Import removes it again.
 */
const FORMULA = /^[=+\-@\t\r]/

function csvCell(value: string): string {
  const safe = FORMULA.test(value) ? `'${value}` : value
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  // The BOM makes Excel read the file as UTF-8, so names with accents survive.
  return `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}

const unescapeCell = (value: string) => value.replace(/^'(?=[=+\-@])/, '').trim()

// Columns ------------------------------------------------------------------------------------

/** Fields a file can fill in: everything on the form except the source picker. */
export function importFields(config: EntityConfig): FieldDef[] {
  return entityFields(config).filter((f) => f.type !== 'source')
}

export function exportHeader(config: EntityConfig): string[] {
  return [...importFields(config).map((f) => f.label), SOURCE_URL, SOURCE_NAME, ...EXPORT_ONLY]
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Names compared without case, spaces or punctuation, as the database does. */
export const nameKey = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase()

const YES = new Set(['yes', 'y', 'true', '1'])
const NO = new Set(['no', 'n', 'false', '0'])

export type Lookups = Partial<Record<OptionSource, readonly SelectOption[]>>

// Export ----------------------------------------------------------------------------------------

export interface ExportRecord extends Record<string, unknown> {
  verification_status?: string
  last_verified_at?: string | null
  source?: { url: string; name: string } | null
}

export function recordsToCsv(
  config: EntityConfig,
  records: readonly ExportRecord[],
  lookups: Lookups,
): string {
  const fields = importFields(config)
  const label = (source: OptionSource, id: unknown) =>
    lookups[source]?.find((o) => o.value === String(id))?.label ?? ''
  const body = records.map((record) => {
    const state = toFormState(fields, record)
    return [
      ...fields.map((f) => {
        const v = state[f.name]
        switch (f.type) {
          case 'relation':
            // Programme options read "Title · University"; a file needs the university alone.
            return v ? (label(f.source, v).split(' · ')[0] ?? '') : ''
          case 'select':
            return f.options.find((o) => o.value === v)?.label ?? String(v ?? '')
          case 'boolean':
            return v ? 'yes' : 'no'
          case 'tags':
            return (v as string[]).join('; ')
          default:
            return String(v ?? '')
        }
      }),
      record.source?.url ?? '',
      record.source?.name ?? '',
      String(record.verification_status ?? ''),
      String(record.last_verified_at ?? '').slice(0, 10),
    ]
  })
  return toCsv([exportHeader(config), ...body])
}

// Import ----------------------------------------------------------------------------------------

export interface ImportRow {
  /** Line in the file, counting the header as line 1. */
  line: number
  label: string
  values: Record<string, unknown>
  source: { url: string; name: string }
  errors: string[]
  /** Already on Uniquest, or earlier in the same file. */
  duplicate: boolean
}

export interface ImportPlan {
  rows: ImportRow[]
  /** Problems with the file as a whole; nothing is imported while there are any. */
  problems: string[]
  /** Columns that were not recognised and will be left out. */
  ignored: string[]
}

/** A record's identity for duplicate checks, the same rule as the data quality report. */
export function duplicateKey(config: EntityConfig, values: Record<string, unknown>): string {
  const name = nameKey(String(values[config.labelField] ?? ''))
  switch (config.key) {
    case 'universities':
      return `${String(values.country_id ?? '')}|${name}`
    case 'programmes':
      return `${String(values.university_id ?? '')}|${String(values.degree_level_id ?? '')}|${name}`
    case 'scholarships':
      return `${String(values.university_id ?? '')}|${name}`
  }
}

function matchOption(
  options: readonly SelectOption[],
  text: string,
): { value?: string; error?: string } {
  const wanted = norm(text)
  const hits = options.filter(
    (o) =>
      norm(o.label) === wanted ||
      norm(o.label.split(' · ')[0] ?? '') === wanted ||
      norm(o.value) === wanted,
  )
  if (hits.length === 1) return { value: hits[0]!.value }
  return hits.length ? { error: 'matches more than one entry' } : { error: 'was not found' }
}

export function planImport(
  config: EntityConfig,
  table: string[][],
  lookups: Lookups,
  existingKeys: ReadonlySet<string>,
): ImportPlan {
  const fields = importFields(config)
  const [header = [], ...lines] = table
  const columnOf = new Map<string, number>()
  const ignored: string[] = []
  header.forEach((raw, index) => {
    const h = norm(unescapeCell(raw))
    const field = fields.find((f) => norm(f.label) === h || f.name === h)
    const key =
      field?.name ??
      (norm(SOURCE_URL) === h ? 'source_url' : norm(SOURCE_NAME) === h ? 'source_name' : null)
    if (key && !columnOf.has(key)) columnOf.set(key, index)
    else if (!EXPORT_ONLY.some((e) => norm(e) === h) && raw.trim()) ignored.push(raw.trim())
  })

  const problems: string[] = []
  if (!lines.length) problems.push('The file has no rows under the header.')
  if (lines.length > MAX_IMPORT_ROWS)
    problems.push(`A file can hold up to ${MAX_IMPORT_ROWS} rows. Split it into smaller files.`)
  const missing = fields
    .filter((f) => f.required && f.type !== 'slug' && !columnOf.has(f.name))
    .map((f) => f.label)
  if (!columnOf.has('source_url')) missing.push(SOURCE_URL)
  if (missing.length) problems.push(`These columns are missing: ${missing.join(', ')}.`)
  if (problems.length) return { rows: [], problems, ignored }

  const seen = new Set<string>()
  const rows = lines.map((cells, i): ImportRow => {
    const cell = (key: string) => {
      const index = columnOf.get(key)
      return index === undefined ? '' : unescapeCell(cells[index] ?? '')
    }
    const errors: string[] = []
    const state: FormState = toFormState(fields, null)
    for (const f of fields) {
      const text = cell(f.name)
      if (!text) continue
      switch (f.type) {
        case 'select': {
          const hit = matchOption(f.options, text)
          if (hit.value) state[f.name] = hit.value
          else errors.push(`${f.label}: “${text}” ${hit.error}`)
          break
        }
        case 'relation': {
          let options = lookups[f.source] ?? []
          if (f.dependsOn) {
            const parent = String(state[f.dependsOn] ?? '')
            options = options.filter((o) => o.group === parent)
          }
          const hit = matchOption(options, text)
          if (hit.value) state[f.name] = hit.value
          else errors.push(`${f.label}: “${text}” ${hit.error}`)
          break
        }
        case 'boolean':
        case 'tristate': {
          const word = text.toLowerCase()
          const yes = YES.has(word)
          if (!yes && !NO.has(word)) errors.push(`${f.label}: write yes or no`)
          else state[f.name] = f.type === 'boolean' ? yes : yes ? 'yes' : 'no'
          break
        }
        case 'tags':
          state[f.name] = text
            .split(/[;|]/)
            .map((t) => t.trim())
            .filter(Boolean)
          break
        default:
          state[f.name] = text
      }
    }
    for (const f of fields)
      if (f.type === 'slug' && !String(state[f.name] ?? '').trim())
        state[f.name] = slugify(String(state[f.from] ?? ''))

    const fieldErrors = validateFormState(fields, state)
    const values = toDbValues(fields, state)
    const crossErrors = config.validate?.(values) ?? {}
    for (const [name, message] of Object.entries({ ...fieldErrors, ...crossErrors })) {
      if (!message) continue
      const field = fields.find((f) => f.name === name)
      // A value that couldn't be matched has already been explained.
      if (!errors.some((e) => e.startsWith(`${field?.label ?? name}:`)))
        errors.push(`${field?.label ?? name}: ${message}`)
    }

    const sourceUrl = cell('source_url')
    if (!sourceUrl) errors.push(`${SOURCE_URL}: required, so a reviewer can check the record`)
    else if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(sourceUrl))
      errors.push(`${SOURCE_URL}: enter a full web address starting with https://`)

    const key = duplicateKey(config, values)
    const duplicate = existingKeys.has(key) || seen.has(key)
    seen.add(key)
    return {
      line: i + 2,
      label: String(values[config.labelField] ?? '') || `Row ${i + 2}`,
      values,
      source: { url: sourceUrl, name: cell('source_name') },
      errors,
      duplicate,
    }
  })
  return { rows, problems, ignored }
}

/** A readable name for a source when the file gives none: the site's address. */
export function sourceNameFor(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
