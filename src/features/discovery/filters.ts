import {
  DEGREE_LEVELS,
  FUNDING_TYPES,
  INSTITUTION_TYPES,
  PROVIDER_TYPES,
  TUITION_BANDS,
  LAUNCH_COUNTRIES,
  REGION_OPTIONS,
  regionSlug,
} from '@/constants/catalog'
import type { DegreeLevelCode, FundingType, InstitutionType, ProviderType } from '@/types/catalog'

/**
 * Discovery filters live in the URL so results are shareable, bookmarkable
 * and work with the back button. Every value read from the URL is validated
 * against an allow-list or numeric bounds before it reaches the database.
 */

export const PAGE_SIZE = 12

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LEVEL_CODES = DEGREE_LEVELS.map((l) => l.code)
const TYPE_VALUES = INSTITUTION_TYPES.map((t) => t.value)
const FUNDING_VALUES = FUNDING_TYPES.map((t) => t.value)
const PROVIDER_VALUES = PROVIDER_TYPES.map((t) => t.value)
const TUITION_BAND_IDS = TUITION_BANDS.map((b) => b.id)
const REGION_SLUGS = REGION_OPTIONS.map((r) => r.slug)

// Primitive readers ------------------------------------------------------------

function list(sp: URLSearchParams, key: string, max = 20): string[] {
  const values = sp
    .getAll(key)
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean)
  return [...new Set(values)].slice(0, max)
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a === value)
}

function listOf<T extends string>(sp: URLSearchParams, key: string, allowed: readonly T[]): T[] {
  return list(sp, key).filter((v): v is T => (allowed as readonly string[]).includes(v))
}

function slugs(sp: URLSearchParams, key: string): string[] {
  return list(sp, key).filter((v) => SLUG.test(v))
}

function int(sp: URLSearchParams, key: string, min: number, max: number): number | undefined {
  const raw = sp.get(key)
  if (raw === null || !/^\d+$/.test(raw)) return undefined
  const n = Number(raw)
  return n >= min && n <= max ? n : undefined
}

function intList(sp: URLSearchParams, key: string, min: number, max: number): number[] {
  return [
    ...new Set(
      list(sp, key)
        .filter((v) => /^\d+$/.test(v))
        .map(Number)
        .filter((n) => n >= min && n <= max),
    ),
  ].sort((a, b) => a - b)
}

function flag(sp: URLSearchParams, key: string): boolean {
  return sp.get(key) === '1'
}

function query(sp: URLSearchParams): string {
  return (sp.get('q') ?? '').trim().slice(0, 120)
}

function page(sp: URLSearchParams): number {
  return int(sp, 'page', 1, 10_000) ?? 1
}

const LANGUAGE = /^[A-Za-z][A-Za-z ]{1,30}$/

// Shared programme-level filters -------------------------------------------------

export interface ProgrammeLevelFilters {
  levels: DegreeLevelCode[]
  subjects: string[]
  languages: string[]
  intakes: number[]
  maxDuration?: number
  tuition?: string
  scholarship: boolean
}

function readProgrammeLevel(sp: URLSearchParams): ProgrammeLevelFilters {
  return {
    levels: listOf(sp, 'level', LEVEL_CODES),
    subjects: slugs(sp, 'subject'),
    languages: list(sp, 'lang').filter((l) => LANGUAGE.test(l)),
    intakes: intList(sp, 'intake', 1, 12),
    maxDuration: int(sp, 'max_duration', 1, 120),
    tuition: oneOf(sp.get('tuition'), TUITION_BAND_IDS),
    scholarship: flag(sp, 'scholarship'),
  }
}

export function tuitionRange(bandId: string | undefined): { min?: number; max?: number } {
  const band = TUITION_BANDS.find((b) => b.id === bandId)
  return band ? { min: band.min, max: band.max } : {}
}

// Universities -------------------------------------------------------------------

export const UNIVERSITY_SORTS = ['relevance', 'name', 'tuition_asc', 'tuition_desc'] as const
export type UniversitySort = (typeof UNIVERSITY_SORTS)[number]

export interface UniversityFilters extends ProgrammeLevelFilters {
  q: string
  countries: string[]
  /** Region slugs ("middle-east"). Narrow the countries searched. */
  regions: string[]
  cities: string[]
  types: InstitutionType[]
  international: boolean
  sort: UniversitySort
  page: number
}

export function parseUniversityFilters(sp: URLSearchParams): UniversityFilters {
  return {
    q: query(sp),
    countries: slugs(sp, 'country'),
    regions: listOf(sp, 'region', REGION_SLUGS),
    cities: slugs(sp, 'city'),
    types: listOf(sp, 'type', TYPE_VALUES),
    international: flag(sp, 'intl'),
    ...readProgrammeLevel(sp),
    sort: oneOf(sp.get('sort'), UNIVERSITY_SORTS) ?? 'relevance',
    page: page(sp),
  }
}

// Programmes ---------------------------------------------------------------------

export const PROGRAMME_SORTS = [
  'relevance',
  'name',
  'tuition_asc',
  'tuition_desc',
  'deadline',
] as const
export type ProgrammeSort = (typeof PROGRAMME_SORTS)[number]

export interface ProgrammeFilters extends ProgrammeLevelFilters {
  q: string
  countries: string[]
  /** Region slugs ("middle-east"). Narrow the countries searched. */
  regions: string[]
  types: InstitutionType[]
  sort: ProgrammeSort
  page: number
}

export function parseProgrammeFilters(sp: URLSearchParams): ProgrammeFilters {
  return {
    q: query(sp),
    countries: slugs(sp, 'country'),
    regions: listOf(sp, 'region', REGION_SLUGS),
    types: listOf(sp, 'type', TYPE_VALUES),
    ...readProgrammeLevel(sp),
    sort: oneOf(sp.get('sort'), PROGRAMME_SORTS) ?? 'relevance',
    page: page(sp),
  }
}

// Scholarships -------------------------------------------------------------------

export const SCHOLARSHIP_SORTS = ['deadline', 'relevance', 'name'] as const
export type ScholarshipSort = (typeof SCHOLARSHIP_SORTS)[number]

export interface ScholarshipFilters {
  q: string
  countries: string[]
  /** Region slugs ("middle-east"). Narrow the countries searched. */
  regions: string[]
  universities: string[]
  levels: DegreeLevelCode[]
  subjects: string[]
  funding: FundingType[]
  providers: ProviderType[]
  nationality?: string
  openOnly: boolean
  sort: ScholarshipSort
  page: number
}

export function parseScholarshipFilters(sp: URLSearchParams): ScholarshipFilters {
  const nationality = sp.get('nationality')?.toUpperCase()
  return {
    q: query(sp),
    countries: slugs(sp, 'country'),
    regions: listOf(sp, 'region', REGION_SLUGS),
    universities: slugs(sp, 'university'),
    levels: listOf(sp, 'level', LEVEL_CODES),
    subjects: slugs(sp, 'subject'),
    funding: listOf(sp, 'funding', FUNDING_VALUES),
    providers: listOf(sp, 'provider', PROVIDER_VALUES),
    nationality: nationality && /^[A-Z]{2}$/.test(nationality) ? nationality : undefined,
    openOnly: flag(sp, 'open'),
    sort: oneOf(sp.get('sort'), SCHOLARSHIP_SORTS) ?? 'deadline',
    page: page(sp),
  }
}

// Regions ------------------------------------------------------------------------

/**
 * Countries to search, combining explicit countries with selected regions.
 * No regions: the countries as chosen. Regions only: every country in them.
 * Both: only chosen countries inside those regions (none if they don't overlap).
 */
export function resolveCountries(
  countries: readonly string[],
  regions: readonly string[],
): string[] {
  if (!regions.length) return [...countries]
  const inRegions = LAUNCH_COUNTRIES.filter((c) => regions.includes(regionSlug(c.region))).map(
    (c) => c.slug,
  )
  if (!countries.length) return inRegions
  const both = countries.filter((c) => inRegions.includes(c))
  // A slug that matches nothing, so the search honestly returns no results.
  return both.length ? both : ['no-matching-country']
}

// Updating the URL ---------------------------------------------------------------

export type ParamValue = string | number | boolean | readonly (string | number)[] | undefined | null

/**
 * Return a copy of `sp` with the given keys replaced. Empty values remove the
 * key. Any change other than `page` resets pagination to page 1.
 */
export function withParams(
  sp: URLSearchParams,
  updates: Record<string, ParamValue>,
): URLSearchParams {
  const next = new URLSearchParams(sp)
  for (const [key, value] of Object.entries(updates)) {
    next.delete(key)
    if (value === undefined || value === null || value === false || value === '') continue
    if (Array.isArray(value)) {
      for (const v of value) next.append(key, String(v))
    } else if (value === true) {
      next.set(key, '1')
    } else {
      next.set(key, String(value))
    }
  }
  if (!('page' in updates)) next.delete('page')
  if (next.get('page') === '1') next.delete('page')
  return next
}

/** Keys that count as "active filters" (excludes search text, sort and page). */
export function countActiveFilters(sp: URLSearchParams): number {
  const ignored = new Set(['q', 'sort', 'page'])
  return [...new Set([...sp.keys()])]
    .filter((k) => !ignored.has(k))
    .reduce(
      (n, k) =>
        n +
        sp
          .getAll(k)
          .flatMap((v) => v.split(','))
          .filter(Boolean).length,
      0,
    )
}

export function clearFilters(sp: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams()
  const q = sp.get('q')
  const sort = sp.get('sort')
  if (q) next.set('q', q)
  if (sort) next.set('sort', sort)
  return next
}

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize))
}
