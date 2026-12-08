import type { ExportRecord } from '@/features/admin/csv'
import type { EntityKey } from '@/features/admin/types'
import type { AppRole } from '@/features/authentication/auth-context'
import { adminRequest as run } from './admin'

/**
 * Platform administration: accounts, staff activity, data quality, settings and
 * living costs. Every call runs as the signed-in person, and the database checks
 * their role on each one (see 20261208090000_production_admin.sql).
 */

type Row = Record<string, unknown>

// Accounts ------------------------------------------------------------------------------

export interface Account {
  id: string
  email: string
  name: string | null
  joinedAt: string | null
  lastSignInAt: string | null
  confirmed: boolean
  access: AppRole
}

export const ACCOUNTS_PAGE_SIZE = 25

export async function listAccounts(opts: {
  q: string
  level: AppRole | ''
  page: number
}): Promise<{ items: Account[]; total: number }> {
  const { data } = await run<Row[]>((db) =>
    db.rpc('admin_users', {
      p_query: opts.q.trim() || null,
      p_level: opts.level || null,
      p_limit: ACCOUNTS_PAGE_SIZE,
      p_offset: (Math.max(1, opts.page) - 1) * ACCOUNTS_PAGE_SIZE,
    }),
  )
  return {
    items: data.map((r) => ({
      id: String(r.id),
      email: String(r.email ?? ''),
      name: (r.full_name as string | null) ?? null,
      joinedAt: (r.joined_at as string | null) ?? null,
      lastSignInAt: (r.last_sign_in_at as string | null) ?? null,
      confirmed: r.confirmed === true,
      access: r.access as AppRole,
    })),
    total: Number(data[0]?.total ?? 0),
  }
}

export async function setAccessLevel(userId: string, level: AppRole): Promise<void> {
  await run((db) => db.rpc('set_access_level', { p_user: userId, p_level: level }))
}

// Staff activity -------------------------------------------------------------------------

export interface StaffMember {
  id: string
  name: string | null
  email: string
  access: AppRole
  staffSince: string | null
  changes: number
  created: number
  submitted: number
  reviewed: number
  lastActive: string | null
}

export async function getStaffActivity(days: number): Promise<StaffMember[]> {
  const { data } = await run<Row[]>((db) => db.rpc('staff_activity', { p_days: days }))
  return data.map((r) => ({
    id: String(r.id),
    name: (r.full_name as string | null) ?? null,
    email: String(r.email ?? ''),
    access: r.access as AppRole,
    staffSince: (r.staff_since as string | null) ?? null,
    changes: Number(r.changes),
    created: Number(r.created),
    submitted: Number(r.submitted),
    reviewed: Number(r.reviewed),
    lastActive: (r.last_active as string | null) ?? null,
  }))
}

export interface ActivityEntry {
  id: number
  table: string
  action: 'INSERT' | 'UPDATE' | 'DELETE'
  columns: string[]
  at: string
  label: string | null
  link: { entity: 'universities' | 'programmes' | 'scholarships'; id: string } | null
  actorName: string | null
}

export const ACTIVITY_PAGE_SIZE = 40

export async function getActivity(opts: {
  actor: string | null
  table: string | null
  before: number | null
}): Promise<ActivityEntry[]> {
  const { data } = await run<Row[]>((db) =>
    db.rpc('activity_log', {
      p_actor: opts.actor,
      p_table: opts.table,
      p_before: opts.before,
      p_limit: ACTIVITY_PAGE_SIZE,
    }),
  )
  return data.map((r) => ({
    id: Number(r.id),
    table: String(r.table_name),
    action: r.action as ActivityEntry['action'],
    columns: (r.changed_columns as string[] | null) ?? [],
    at: String(r.changed_at),
    label: (r.label as string | null) ?? null,
    link:
      r.link_entity && r.link_id
        ? {
            entity: r.link_entity as 'universities' | 'programmes' | 'scholarships',
            id: String(r.link_id),
          }
        : null,
    actorName: (r.actor_name as string | null) ?? null,
  }))
}

// Data quality -------------------------------------------------------------------------------

export type QualityEntity = 'universities' | 'programmes' | 'scholarships' | 'countries'

export interface QualityCheck {
  check: string
  entity: QualityEntity
  count: number
  items: { id: string; label: string; detail: string | null; status: string | null }[]
}

export interface CountryCoverage {
  country: string
  slug: string
  region: string
  universities: number
  programmes: number
  scholarships: number
  living_costs: boolean
}

export interface QualityReport {
  checks: QualityCheck[]
  coverage: CountryCoverage[]
  max_age_days: number
  generated_at: string
}

export async function getQualityReport(): Promise<QualityReport> {
  const { data } = await run<QualityReport>((db) => db.rpc('data_quality_report'))
  return data
}

// Settings ------------------------------------------------------------------------------------

export interface MatchingWeights {
  academic: number
  financial: number
  programme: number
  country: number
  other: number
}

export interface AssistantSetting {
  enabled: boolean
  per_minute: number
  per_student_per_day: number
  total_per_day: number
}

export interface EmailSetting {
  enabled: boolean
  from: string
  site_url: string
}

export interface PlatformSettings {
  matching_weights: MatchingWeights
  verification_max_age_days: number
  assistant: AssistantSetting
  notification_emails: EmailSetting
  updatedAt: Record<string, string>
}

export type SettingKey = Exclude<keyof PlatformSettings, 'updatedAt'>

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const { data } = await run<Row[]>((db) =>
    db
      .from('platform_settings')
      .select('key,value,updated_at')
      .in('key', [
        'matching_weights',
        'verification_max_age_days',
        'assistant',
        'notification_emails',
      ]),
  )
  const value = (key: SettingKey) => data.find((r) => r.key === key)?.value
  const assistant = (value('assistant') ?? {}) as Partial<AssistantSetting>
  const emails = (value('notification_emails') ?? {}) as Partial<EmailSetting>
  return {
    matching_weights: value('matching_weights') as MatchingWeights,
    verification_max_age_days: Number(value('verification_max_age_days') ?? 365),
    assistant: {
      enabled: assistant.enabled === true,
      per_minute: Number(assistant.per_minute ?? 6),
      per_student_per_day: Number(assistant.per_student_per_day ?? 40),
      total_per_day: Number(assistant.total_per_day ?? 1000),
    },
    notification_emails: {
      enabled: emails.enabled === true,
      from: String(emails.from ?? ''),
      site_url: String(emails.site_url ?? ''),
    },
    updatedAt: Object.fromEntries(data.map((r) => [String(r.key), String(r.updated_at)])),
  }
}

/** Save one setting. The database checks the value and explains what is wrong. */
export async function saveSetting<K extends SettingKey>(
  key: K,
  value: PlatformSettings[K],
): Promise<void> {
  const { data } = await run<Row[]>((db) =>
    db.from('platform_settings').update({ value }).eq('key', key).select('key'),
  )
  if (!data.length) throw new Error('Only administrators can change settings.')
}

/** null: the project doesn't let the check run. */
export async function getEmailSetupStatus(): Promise<{
  key_stored: boolean | null
  schedule_active: boolean | null
}> {
  const { data } = await run<{ key_stored: boolean | null; schedule_active: boolean | null }>(
    (db) => db.rpc('email_setup_status'),
  )
  return data
}

// Living costs ---------------------------------------------------------------------------------

export const LIVING_COST_CATEGORIES = [
  'total',
  'accommodation',
  'food',
  'transport',
  'health_insurance',
  'personal',
  'other',
] as const
export type LivingCostCategory = (typeof LIVING_COST_CATEGORIES)[number]

export interface LivingCost {
  id: string
  countryId: string
  cityId: string | null
  cityName: string | null
  category: LivingCostCategory
  monthlyMin: number
  monthlyMax: number
  currency: string
  year: number
  notes: string | null
  checkedOn: string
  sourceId: string
  sourceName: string | null
  sourceUrl: string | null
}

export async function listLivingCosts(countryId: string): Promise<LivingCost[]> {
  const { data } = await run<Row[]>((db) =>
    db
      .from('living_costs')
      .select(
        'id,country_id,city_id,category,monthly_min,monthly_max,currency_code,reference_year,notes,last_verified_at,source_id,city:cities(name),source:data_sources(name,url)',
      )
      .eq('country_id', countryId)
      .order('reference_year', { ascending: false }),
  )
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Row | null | undefined
  return data.map((r) => ({
    id: String(r.id),
    countryId: String(r.country_id),
    cityId: (r.city_id as string | null) ?? null,
    cityName: (one(r.city)?.name as string | undefined) ?? null,
    category: r.category as LivingCostCategory,
    monthlyMin: Number(r.monthly_min),
    monthlyMax: Number(r.monthly_max),
    currency: String(r.currency_code),
    year: Number(r.reference_year),
    notes: (r.notes as string | null) ?? null,
    checkedOn: String(r.last_verified_at).slice(0, 10),
    sourceId: String(r.source_id),
    sourceName: (one(r.source)?.name as string | undefined) ?? null,
    sourceUrl: (one(r.source)?.url as string | undefined) ?? null,
  }))
}

export interface LivingCostInput {
  country_id: string
  city_id: string | null
  category: LivingCostCategory
  monthly_min: number
  monthly_max: number
  currency_code: string
  reference_year: number
  notes: string | null
  last_verified_at: string
  source_id: string
}

export async function saveLivingCost(id: string | null, values: LivingCostInput): Promise<void> {
  const { data } = await run<Row[]>((db) =>
    id
      ? db.from('living_costs').update(values).eq('id', id).select('id')
      : db.from('living_costs').insert(values).select('id'),
  )
  if (!data.length) throw new Error('Only administrators can change living costs.')
}

export async function deleteLivingCost(id: string): Promise<void> {
  const { data } = await run<Row[]>((db) =>
    db.from('living_costs').delete().eq('id', id).select('id'),
  )
  if (!data.length) throw new Error('Only administrators can change living costs.')
}

// CSV import and export ------------------------------------------------------------------------

const CHUNK = 1000

/** Every record of a kind, whatever its status, with its source. */
export async function exportRecords(entity: EntityKey): Promise<ExportRecord[]> {
  const all: ExportRecord[] = []
  for (let from = 0; ; from += CHUNK) {
    const { data } = await run<ExportRecord[]>((db) =>
      db
        .from(entity)
        .select('*,source:data_sources(url,name)')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + CHUNK - 1),
    )
    all.push(
      ...data.map((r) => ({
        ...r,
        source: (Array.isArray(r.source) ? r.source[0] : r.source) ?? null,
      })),
    )
    if (data.length < CHUNK) return all
  }
}

const KEY_COLUMNS: Record<EntityKey, string> = {
  universities: 'name,country_id',
  programmes: 'title,university_id,degree_level_id',
  scholarships: 'name,university_id',
}

/** What is already on Uniquest, to flag duplicates before importing. */
export async function existingRecordKeys(
  entity: EntityKey,
  key: (values: Row) => string,
): Promise<Set<string>> {
  const keys = new Set<string>()
  for (let from = 0; ; from += CHUNK) {
    const { data } = await run<Row[]>((db) =>
      db
        .from(entity)
        .select(KEY_COLUMNS[entity])
        .order('id', { ascending: true })
        .range(from, from + CHUNK - 1),
    )
    for (const r of data) keys.add(key(r))
    if (data.length < CHUNK) return keys
  }
}

/** The id of the source with this address, added first if it is new. */
export async function sourceIdFor(
  url: string,
  name: string,
  type: 'university_website' | 'scholarship_provider',
): Promise<string> {
  const { data } = await run<Row[]>((db) =>
    db.from('data_sources').select('id').eq('url', url).limit(1),
  )
  if (data[0]) return String(data[0].id)
  const { data: created } = await run<Row>((db) =>
    db.from('data_sources').insert({ url, name, source_type: type }).select('id').single(),
  )
  return String(created.id)
}

/** A new draft. It is published only after a reviewer verifies it. */
export async function createDraft(entity: EntityKey, values: Row): Promise<string> {
  const { data } = await run<Row>((db) => db.from(entity).insert(values).select('id').single())
  return String(data.id)
}

// Error reports (Phase 9) ----------------------------------------------------------------------

export interface ErrorReportEntry {
  id: number
  message: string
  stack: string | null
  path: string
  release: string | null
  occurrences: number
  firstSeen: string
  lastSeen: string
  resolvedAt: string | null
}

export const ERROR_REPORTS_SHOWN = 100

export async function listErrorReports(
  status: 'open' | 'fixed',
): Promise<{ items: ErrorReportEntry[]; total: number }> {
  const { data, count } = await run<Row[]>((db) => {
    const query = db
      .from('client_errors')
      .select(
        'id, message, stack, path, release, occurrences, first_seen, last_seen, resolved_at',
        {
          count: 'exact',
        },
      )
    return (
      status === 'open' ? query.is('resolved_at', null) : query.not('resolved_at', 'is', null)
    )
      .order('last_seen', { ascending: false })
      .limit(ERROR_REPORTS_SHOWN)
  })
  return {
    items: data.map((r) => ({
      id: Number(r.id),
      message: String(r.message),
      stack: (r.stack as string | null) ?? null,
      path: String(r.path),
      release: (r.release as string | null) ?? null,
      occurrences: Number(r.occurrences),
      firstSeen: String(r.first_seen),
      lastSeen: String(r.last_seen),
      resolvedAt: (r.resolved_at as string | null) ?? null,
    })),
    total: count ?? data.length,
  }
}

export async function setErrorReportFixed(id: number, fixed: boolean): Promise<void> {
  await run((db) => db.rpc('set_client_error_resolved', { p_id: id, p_resolved: fixed }))
}

export async function deleteErrorReport(id: number): Promise<void> {
  const { data } = await run<Row[]>((db) =>
    db.from('client_errors').delete().eq('id', id).select('id'),
  )
  if (!data.length) throw new Error('Only administrators can delete error reports.')
}
