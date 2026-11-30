import {
  DEGREE_LEVELS,
  DURATION_OPTIONS,
  FUNDING_TYPES,
  INSTITUTION_TYPES,
  LAUNCH_COUNTRIES,
  REGION_OPTIONS,
  regionSlug,
  MONTHS,
  PROVIDER_TYPES,
  TEACHING_LANGUAGES,
  TUITION_BANDS,
} from '@/constants/catalog'
import type { CityOption, SubjectCategory } from '@/types/catalog'

/**
 * Declarative filter definitions. The same definitions drive the desktop
 * sidebar, the mobile filter sheet and the active-filter chips, so labels
 * and behaviour can never drift apart.
 */

export interface FilterOption {
  value: string
  label: string
  /** ISO code to render a flag next to the label. */
  flag?: string
  /** Indent level for nested options (e.g. subject children). */
  depth?: number
}

export type FilterDef =
  | {
      kind: 'multi'
      key: string
      title: string
      options: FilterOption[]
      display: 'checkbox' | 'chips'
      collapseAfter?: number
    }
  | { kind: 'single'; key: string; title: string; options: FilterOption[] }
  | { kind: 'flag'; key: string; title: string; label: string; description?: string }
  | { kind: 'select'; key: string; title: string; placeholder: string; options: FilterOption[] }

/** Countries, limited to the selected regions when any are chosen. */
export function countryOptions(regions: readonly string[] = []): FilterOption[] {
  return LAUNCH_COUNTRIES.filter(
    (c) => !regions.length || regions.includes(regionSlug(c.region)),
  ).map((c) => ({ value: c.slug, label: c.name, flag: c.iso2 }))
}

const regionOptions: FilterOption[] = REGION_OPTIONS.map((r) => ({ value: r.slug, label: r.name }))

const levelOptions: FilterOption[] = DEGREE_LEVELS.map((l) => ({ value: l.code, label: l.name }))
const typeOptions: FilterOption[] = INSTITUTION_TYPES.map((t) => ({
  value: t.value,
  label: t.label,
}))
const tuitionOptions: FilterOption[] = TUITION_BANDS.map((b) => ({ value: b.id, label: b.label }))
const durationOptions: FilterOption[] = DURATION_OPTIONS.map((d) => ({
  value: String(d.months),
  label: d.label,
}))
const languageOptions: FilterOption[] = TEACHING_LANGUAGES.map((l) => ({ value: l, label: l }))
const intakeOptions: FilterOption[] = MONTHS.map((m, i) => ({
  value: String(i + 1),
  label: m.slice(0, 3),
}))

/** Top-level subjects followed by their children, indented. */
export function subjectOptions(subjects: readonly SubjectCategory[] | undefined): FilterOption[] {
  if (!subjects?.length) return []
  const parents = subjects.filter((s) => !s.parentId)
  return parents.flatMap((p) => [
    { value: p.slug, label: p.name },
    ...subjects
      .filter((s) => s.parentId === p.id)
      .map((c) => ({ value: c.slug, label: c.name, depth: 1 })),
  ])
}

export function cityOptions(
  cities: readonly CityOption[] | undefined,
  countries: readonly string[],
): FilterOption[] {
  if (!cities?.length) return []
  return cities
    .filter((c) => !countries.length || countries.includes(c.countrySlug))
    .map((c) => ({ value: c.slug, label: c.name }))
}

interface DynamicOptions {
  subjects: FilterOption[]
  cities?: FilterOption[]
  /** Selected region slugs, used to narrow the country list. */
  regions?: readonly string[]
}

/** Region chips followed by the (region-filtered) country list. */
function locationDefs(dynamic: DynamicOptions, countryTitle = 'Country'): FilterDef[] {
  return [
    { kind: 'multi', key: 'region', title: 'Region', options: regionOptions, display: 'chips' },
    {
      kind: 'multi',
      key: 'country',
      title: countryTitle,
      options: countryOptions(dynamic.regions),
      display: 'checkbox',
      collapseAfter: 8,
    },
  ]
}

function programmeLevelDefs(dynamic: DynamicOptions): FilterDef[] {
  return [
    { kind: 'multi', key: 'level', title: 'Degree level', options: levelOptions, display: 'chips' },
    ...(dynamic.subjects.length
      ? [
          {
            kind: 'multi',
            key: 'subject',
            title: 'Subject area',
            options: dynamic.subjects,
            display: 'checkbox',
            collapseAfter: 8,
          } as const,
        ]
      : []),
    {
      kind: 'single',
      key: 'tuition',
      title: 'International tuition per year',
      options: tuitionOptions,
    },
    {
      kind: 'multi',
      key: 'lang',
      title: 'Language of instruction',
      options: languageOptions,
      display: 'checkbox',
      collapseAfter: 5,
    },
    {
      kind: 'multi',
      key: 'intake',
      title: 'Application intake',
      options: intakeOptions,
      display: 'chips',
    },
    { kind: 'single', key: 'max_duration', title: 'Programme duration', options: durationOptions },
    {
      kind: 'flag',
      key: 'scholarship',
      title: 'Funding',
      label: 'Scholarships available',
      description: 'Linked to verified scholarships',
    },
  ]
}

export function universityFilterDefs(dynamic: DynamicOptions): FilterDef[] {
  return [
    ...locationDefs(dynamic),
    ...(dynamic.cities?.length
      ? [
          {
            kind: 'multi',
            key: 'city',
            title: 'City',
            options: dynamic.cities,
            display: 'checkbox',
            collapseAfter: 6,
          } as const,
        ]
      : []),
    {
      kind: 'multi',
      key: 'type',
      title: 'Institution type',
      options: typeOptions,
      display: 'chips',
    },
    ...programmeLevelDefs(dynamic),
    {
      kind: 'flag',
      key: 'intl',
      title: 'International students',
      label: 'Accepts international students',
    },
  ]
}

export function programmeFilterDefs(dynamic: DynamicOptions): FilterDef[] {
  return [
    ...locationDefs(dynamic),
    {
      kind: 'multi',
      key: 'type',
      title: 'Institution type',
      options: typeOptions,
      display: 'chips',
    },
    ...programmeLevelDefs(dynamic),
  ]
}

export function scholarshipFilterDefs(
  dynamic: DynamicOptions & { nationalities: FilterOption[] },
): FilterDef[] {
  return [
    {
      kind: 'select',
      key: 'nationality',
      title: 'Your nationality',
      placeholder: 'Any nationality',
      options: dynamic.nationalities,
    },
    {
      kind: 'flag',
      key: 'open',
      title: 'Status',
      label: 'Open for applications',
      description: 'Hide scholarships whose deadline has passed',
    },
    {
      kind: 'multi',
      key: 'funding',
      title: 'Funding',
      options: FUNDING_TYPES.map((f) => ({ value: f.value, label: f.label })),
      display: 'chips',
    },
    { kind: 'multi', key: 'level', title: 'Degree level', options: levelOptions, display: 'chips' },
    ...locationDefs(dynamic, 'Study country'),
    ...(dynamic.subjects.length
      ? [
          {
            kind: 'multi',
            key: 'subject',
            title: 'Subject area',
            options: dynamic.subjects,
            display: 'checkbox',
            collapseAfter: 8,
          } as const,
        ]
      : []),
    {
      kind: 'multi',
      key: 'provider',
      title: 'Provider',
      options: PROVIDER_TYPES.map((p) => ({ value: p.value, label: p.label })),
      display: 'chips',
    },
  ]
}

/** Human-readable chips for the filters currently applied. */
export function activeFilterChips(
  defs: readonly FilterDef[],
  sp: URLSearchParams,
): { key: string; value: string; label: string }[] {
  return defs.flatMap((def) => {
    const values = sp
      .getAll(def.key)
      .flatMap((v) => v.split(','))
      .filter(Boolean)
    if (def.kind === 'flag')
      return values.includes('1') ? [{ key: def.key, value: '1', label: def.label }] : []
    return values.map((value) => ({
      key: def.key,
      value,
      label: def.options.find((o) => o.value === value)?.label ?? value,
    }))
  })
}
