/**
 * Declarative descriptions of admin-managed records. A single generic form,
 * list and editor render every record type from these definitions.
 */

export type EntityKey = 'universities' | 'programmes' | 'scholarships'

/** Option lists loaded from the database (see services/admin.ts). */
export type OptionSource =
  | 'countries'
  | 'cities'
  | 'degree_levels'
  | 'subjects'
  | 'currencies'
  | 'universities'
  | 'programmes'

export interface SelectOption {
  value: string
  label: string
  group?: string
}

interface BaseField {
  name: string
  label: string
  hint?: string
  required?: boolean
  /** Spans both columns of the form grid. */
  wide?: boolean
}

export type FieldDef =
  | (BaseField & {
      type: 'text'
      maxLength?: number
      placeholder?: string
      pattern?: RegExp
      patternMessage?: string
    })
  | (BaseField & { type: 'textarea'; maxLength?: number; rows?: number })
  | (BaseField & { type: 'url' })
  | (BaseField & { type: 'slug'; from: string })
  | (BaseField & { type: 'integer'; min?: number; max?: number })
  | (BaseField & { type: 'number'; min?: number; max?: number; step?: number })
  | (BaseField & { type: 'date' })
  | (BaseField & { type: 'select'; options: readonly SelectOption[]; placeholder?: string })
  | (BaseField & {
      type: 'relation'
      source: OptionSource
      placeholder?: string
      dependsOn?: string
    })
  | (BaseField & { type: 'boolean'; description?: string })
  | (BaseField & { type: 'tristate'; yes?: string; no?: string })
  | (BaseField & { type: 'tags'; suggestions: readonly string[] })
  | (BaseField & { type: 'source' })

export interface FormSection {
  title: string
  description?: string
  fields: FieldDef[]
}

/** A one-to-many child collection edited inside its parent (fees, intakes...). */
export interface ChildCollection {
  table: string
  foreignKey: string
  title: string
  description?: string
  /** Fields of a child row. */
  fields: FieldDef[]
  /** How a row is summarised in the list. */
  summary: (
    row: Record<string, unknown>,
    lookup: (source: OptionSource, id: unknown) => string,
  ) => {
    title: string
    detail?: string
  }
  orderBy?: string
  /** Extra cross-field validation; return field-keyed errors. */
  validate?: (values: Record<string, unknown>) => Record<string, string>
}

/** A many-to-many link edited as a multi-select (degree levels, nationalities...). */
export interface JunctionCollection {
  table: string
  foreignKey: string
  valueKey: string
  title: string
  description?: string
  options: OptionSource | 'nationalities'
  /** Hide the editor when this boolean field on the parent is true. */
  hiddenWhen?: string
}

export interface EntityConfig {
  key: EntityKey
  singular: string
  plural: string
  /** Column used as the record's display name. */
  labelField: 'name' | 'title'
  sections: FormSection[]
  children?: ChildCollection[]
  junctions?: JunctionCollection[]
  /** Extra cross-field validation; return field-keyed errors. */
  validate?: (values: Record<string, unknown>) => Record<string, string>
}
