import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import type { EntityKey, OptionSource, SelectOption } from '@/features/admin/types'
import type { VerificationStatus } from '@/types/catalog'

/**
 * Staff data access. Every call runs as the signed-in user through the
 * publishable key, so Row Level Security and the workflow functions in the
 * database decide what is allowed. Nothing here can bypass them.
 */

type Row = Record<string, unknown>

export class AdminError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'AdminError'
  }
}

interface PgError {
  code?: string
  message?: string
  details?: string
}

/** Turn database errors into messages staff can act on. */
export function explainAdminError(error: unknown): string {
  const e = (error ?? {}) as PgError
  const msg = e.message ?? ''
  // Workflow and permission errors raised by our own functions are written for people.
  if (
    e.code === 'P0001' ||
    (e.code === '22023' && msg) ||
    (e.code === '42501' && !/row-level security|permission denied/i.test(msg))
  )
    return msg
  if (e.code === 'P0002') return 'This record no longer exists.'
  if (e.code === '23505')
    return /slug/.test(msg + (e.details ?? ''))
      ? 'That URL slug is already used by another record.'
      : 'A record with these details already exists.'
  if (e.code === '23503')
    return 'This links to a record that no longer exists, or other records still depend on it.'
  if (e.code === '23514') return 'One of the values is not allowed. Check the highlighted fields.'
  if (e.code === '42501')
    return 'You don’t have permission for this, or the record is locked while it is in review.'
  if (error instanceof TypeError || /fetch|network/i.test(msg))
    return 'We couldn’t reach the server. Check your connection.'
  return 'Something went wrong. Please try again.'
}

interface HeaderRequest {
  setHeader: (name: string, value: string) => unknown
}

async function run<T>(
  fn: (db: SupabaseClient) => PromiseLike<{ data: unknown; error: unknown; count?: number | null }>,
): Promise<{ data: T; count: number | null }> {
  let result: { data: unknown; error: unknown; count?: number | null }
  try {
    const request = fn(await getSupabase())
    // Unpublished records are visible only to staff requests carrying this
    // header, so staff browsing the public site see what visitors see.
    if ('setHeader' in request) (request as HeaderRequest).setHeader('x-uniquest-context', 'admin')
    result = await request
  } catch (error) {
    throw new AdminError(explainAdminError(error), error)
  }
  if (result.error) throw new AdminError(explainAdminError(result.error), result.error)
  return { data: result.data as T, count: result.count ?? null }
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`

// Overview ------------------------------------------------------------------------

export interface AdminOverview {
  universities: Partial<Record<VerificationStatus, number>>
  programmes: Partial<Record<VerificationStatus, number>>
  scholarships: Partial<Record<VerificationStatus, number>>
  outdated: number
  users: number | null
  staff: number | null
  recent: {
    table_name: EntityKey
    record_key: string
    action: 'INSERT' | 'UPDATE' | 'DELETE'
    changed_columns: string[] | null
    changed_at: string
    label: string | null
    changed_by_name: string | null
  }[]
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const { data } = await run<AdminOverview>((db) => db.rpc('admin_overview'))
  return data
}

// Lists ------------------------------------------------------------------------------

export interface AdminListItem {
  id: string
  label: string
  subtitle: string
  status: VerificationStatus
  updatedAt: string
  submittedAt: string | null
  lastVerifiedAt: string | null
}

const LIST_SELECT: Record<EntityKey, string> = {
  universities:
    'id,name,verification_status,updated_at,submitted_at,last_verified_at,country:countries(name),city:cities(name)',
  programmes:
    'id,title,verification_status,updated_at,submitted_at,last_verified_at,university:universities(name),degree_level:degree_levels(name)',
  scholarships:
    'id,name,provider_name,verification_status,updated_at,submitted_at,last_verified_at',
}

const one = (v: unknown): Row | null => (Array.isArray(v) ? (v[0] ?? null) : (v as Row | null))

function toListItem(entity: EntityKey, r: Row): AdminListItem {
  const subtitle =
    entity === 'universities'
      ? [one(r.city)?.name, one(r.country)?.name].filter(Boolean).join(', ')
      : entity === 'programmes'
        ? [one(r.degree_level)?.name, one(r.university)?.name].filter(Boolean).join(' · ')
        : String(r.provider_name ?? '')
  return {
    id: String(r.id),
    label: String(r.name ?? r.title),
    subtitle,
    status: r.verification_status as VerificationStatus,
    updatedAt: String(r.updated_at),
    submittedAt: (r.submitted_at as string | null) ?? null,
    lastVerifiedAt: (r.last_verified_at as string | null) ?? null,
  }
}

export const ADMIN_PAGE_SIZE = 20

export async function listRecords(
  entity: EntityKey,
  opts: { q?: string; status?: VerificationStatus | 'all'; page?: number },
): Promise<{ items: AdminListItem[]; total: number }> {
  const page = Math.max(1, opts.page ?? 1)
  const labelColumn = entity === 'programmes' ? 'title' : 'name'
  const { data, count } = await run<Row[]>((db) => {
    let query = db.from(entity).select(LIST_SELECT[entity], { count: 'exact' })
    if (opts.status && opts.status !== 'all') query = query.eq('verification_status', opts.status)
    if (opts.q?.trim()) query = query.ilike(labelColumn, like(opts.q.trim()))
    return query
      .order('updated_at', { ascending: false })
      .range((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1)
  })
  return { items: data.map((r) => toListItem(entity, r)), total: count ?? data.length }
}

export interface QueueItem extends AdminListItem {
  entity: EntityKey
}

/** Everything waiting for a reviewer, oldest submission first. */
export async function getVerificationQueue(): Promise<QueueItem[]> {
  const entities: EntityKey[] = ['universities', 'programmes', 'scholarships']
  const lists = await Promise.all(
    entities.map(async (entity) => {
      const { data } = await run<Row[]>((db) =>
        db
          .from(entity)
          .select(LIST_SELECT[entity])
          .in('verification_status', ['submitted', 'under_review'])
          .order('submitted_at', { ascending: true, nullsFirst: true })
          .limit(200),
      )
      return data.map((r) => ({ ...toListItem(entity, r), entity }))
    }),
  )
  return lists.flat().sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
}

// Single records ------------------------------------------------------------------------

/** A record plus its staff-only workflow details (who edited, submitted, reviewed). */
export async function getRecord(entity: EntityKey, id: string): Promise<Row | null> {
  const [{ data: record }, { data: workflow }] = await Promise.all([
    run<Row | null>((db) => db.from(entity).select('*').eq('id', id).maybeSingle()),
    run<Row | null>((db) =>
      db
        .from('record_workflow')
        .select('created_by,updated_by,submitted_by,reviewed_by,reviewed_at,review_notes')
        .eq('entity_type', entity)
        .eq('entity_id', id)
        .maybeSingle(),
    ),
  ])
  return record ? { ...record, ...workflow } : null
}

export async function saveRecord(
  entity: EntityKey,
  id: string | null,
  values: Row,
): Promise<string> {
  if (id) {
    const { data } = await run<Row[]>((db) =>
      db.from(entity).update(values).eq('id', id).select('id'),
    )
    if (!data.length)
      throw new AdminError(
        'This record is locked while it is in review. Start a revision to edit it.',
      )
    return id
  }
  const { data } = await run<Row>((db) => db.from(entity).insert(values).select('id').single())
  return String(data.id)
}

export async function transitionRecord(
  entity: EntityKey,
  id: string,
  to: VerificationStatus,
  notes?: string,
): Promise<void> {
  await run((db) =>
    db.rpc('transition_record', { p_entity: entity, p_id: id, p_to: to, p_notes: notes ?? null }),
  )
}

export async function deleteDraft(entity: EntityKey, id: string): Promise<void> {
  const { data } = await run<Row[]>((db) => db.from(entity).delete().eq('id', id).select('id'))
  if (!data.length)
    throw new AdminError(
      'Only administrators can delete records, and only drafts that were never published.',
    )
}

export interface HistoryEntry {
  kind: 'status' | 'edit'
  at: string
  actor: string
  title: string
  detail?: string
}

export async function getRecordHistory(entity: EntityKey, id: string): Promise<HistoryEntry[]> {
  const [{ data: transitions }, { data: audits }] = await Promise.all([
    run<Row[]>((db) =>
      db
        .from('verification_records')
        .select('from_status,to_status,actor_id,notes,created_at')
        .eq('entity_type', entity)
        .eq('entity_id', id)
        .order('created_at', { ascending: false })
        .limit(50),
    ),
    run<Row[]>((db) =>
      db
        .from('audit_logs')
        .select('action,changed_columns,changed_by,changed_at')
        .eq('table_name', entity)
        .eq('record_key', id)
        .order('changed_at', { ascending: false })
        .limit(50),
    ),
  ])
  const ids = [
    ...new Set(
      [...transitions.map((t) => t.actor_id), ...audits.map((a) => a.changed_by)].filter(Boolean),
    ),
  ]
  const names = new Map<string, string>()
  if (ids.length) {
    const { data } = await run<Row[]>((db) => db.rpc('staff_names', { p_ids: ids }))
    for (const n of data) names.set(String(n.id), String(n.full_name))
  }
  const who = (id: unknown) => (id ? (names.get(String(id)) ?? 'Staff member') : 'System import')

  const entries: HistoryEntry[] = [
    ...transitions.map((t) => ({
      kind: 'status' as const,
      at: String(t.created_at),
      actor: who(t.actor_id),
      title: `${String(t.from_status).replace('_', ' ')} → ${String(t.to_status).replace('_', ' ')}`,
      detail: (t.notes as string | null) ?? undefined,
    })),
    ...audits
      .filter(
        (a) =>
          a.action !== 'UPDATE' ||
          !(a.changed_columns as string[] | null)?.every((c) => STATUS_COLUMNS.has(c)),
      )
      .map((a) => ({
        kind: 'edit' as const,
        at: String(a.changed_at),
        actor: who(a.changed_by),
        title: a.action === 'INSERT' ? 'Created' : a.action === 'DELETE' ? 'Deleted' : 'Edited',
        detail:
          a.action === 'UPDATE'
            ? (a.changed_columns as string[] | null)
                ?.filter((c) => !STATUS_COLUMNS.has(c))
                .join(', ')
            : undefined,
      })),
  ]
  return entries.sort((a, b) => b.at.localeCompare(a.at))
}

const STATUS_COLUMNS = new Set(['verification_status', 'submitted_at', 'last_verified_at'])

// Children and junctions ---------------------------------------------------------------

export async function listChildren(
  table: string,
  foreignKey: string,
  parentId: string,
  orderBy?: string,
) {
  const { data } = await run<Row[]>((db) => {
    const q = db.from(table).select('*').eq(foreignKey, parentId)
    return orderBy
      ? q.order(orderBy, { ascending: true })
      : q.order('created_at', { ascending: true })
  })
  return data
}

export async function saveChild(table: string, id: string | null, values: Row): Promise<void> {
  if (id) {
    const { data } = await run<Row[]>((db) =>
      db.from(table).update(values).eq('id', id).select('id'),
    )
    if (!data.length) throw new AdminError('This record is locked while it is in review.')
  } else {
    await run((db) => db.from(table).insert(values))
  }
}

export async function deleteChild(table: string, id: string): Promise<void> {
  const { data } = await run<Row[]>((db) => db.from(table).delete().eq('id', id).select('id'))
  if (!data.length) throw new AdminError('This record is locked while it is in review.')
}

export async function listJunction(
  table: string,
  foreignKey: string,
  valueKey: string,
  parentId: string,
) {
  const { data } = await run<Row[]>((db) =>
    db.from(table).select(valueKey).eq(foreignKey, parentId),
  )
  return data.map((r) => String(r[valueKey]))
}

/** Replace a parent's links with exactly `values`. */
export async function setJunction(
  table: string,
  foreignKey: string,
  valueKey: string,
  parentId: string,
  values: readonly string[],
): Promise<void> {
  const current = await listJunction(table, foreignKey, valueKey, parentId)
  const toAdd = values.filter((v) => !current.includes(v))
  const toRemove = current.filter((v) => !values.includes(v))
  if (toRemove.length)
    await run((db) => db.from(table).delete().eq(foreignKey, parentId).in(valueKey, toRemove))
  if (toAdd.length)
    await run((db) =>
      db.from(table).insert(toAdd.map((v) => ({ [foreignKey]: parentId, [valueKey]: v }))),
    )
}

// Options and reference data ------------------------------------------------------------

export async function loadOptions(source: OptionSource): Promise<SelectOption[]> {
  switch (source) {
    case 'countries': {
      const { data } = await run<Row[]>((db) =>
        db.from('countries').select('id,name,region').order('name'),
      )
      return data.map((r) => ({
        value: String(r.id),
        label: String(r.name),
        group: String(r.region),
      }))
    }
    case 'cities': {
      const { data } = await run<Row[]>((db) =>
        db.from('cities').select('id,name,country_id').order('name'),
      )
      return data.map((r) => ({
        value: String(r.id),
        label: String(r.name),
        group: String(r.country_id),
      }))
    }
    case 'degree_levels': {
      const { data } = await run<Row[]>((db) =>
        db.from('degree_levels').select('id,name').order('sort_order'),
      )
      return data.map((r) => ({ value: String(r.id), label: String(r.name) }))
    }
    case 'subjects': {
      const { data } = await run<Row[]>((db) =>
        db.from('subject_categories').select('id,name,parent_id').order('sort_order'),
      )
      const parents = data.filter((r) => !r.parent_id)
      return parents.flatMap((p) => [
        { value: String(p.id), label: String(p.name) },
        ...data
          .filter((c) => c.parent_id === p.id)
          .map((c) => ({
            value: String(c.id),
            label: `${p.name}: ${c.name}`,
            group: String(p.name),
          })),
      ])
    }
    case 'currencies': {
      const { data } = await run<Row[]>((db) =>
        db.from('currencies').select('code,name').order('code'),
      )
      return data.map((r) => ({ value: String(r.code), label: `${r.code} · ${r.name}` }))
    }
    case 'universities': {
      const { data } = await run<Row[]>((db) =>
        db.from('universities').select('id,name,country:countries(name)').order('name').limit(2000),
      )
      return data.map((r) => ({
        value: String(r.id),
        label: String(r.name),
        group: String(one(r.country)?.name ?? ''),
      }))
    }
    case 'programmes': {
      const { data } = await run<Row[]>((db) =>
        db
          .from('programmes')
          .select('id,title,university:universities(name)')
          .order('title')
          .limit(2000),
      )
      return data.map((r) => ({
        value: String(r.id),
        label: `${r.title} · ${one(r.university)?.name ?? ''}`,
        group: String(one(r.university)?.name ?? ''),
      }))
    }
  }
}

export async function createCity(countryId: string, name: string): Promise<SelectOption> {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const { data } = await run<Row>((db) =>
    db
      .from('cities')
      .insert({ country_id: countryId, name: name.trim(), slug })
      .select('id,name,country_id')
      .single(),
  )
  return { value: String(data.id), label: String(data.name), group: String(data.country_id) }
}

export interface DataSource {
  id: string
  name: string
  url: string
  sourceType: string
}

export async function searchSources(q: string): Promise<DataSource[]> {
  // Characters with meaning in PostgREST's or() syntax are removed, so user
  // input can never change the structure of the filter.
  const term = q.replace(/[,()"\\]/g, ' ').trim()
  const { data } = await run<Row[]>((db) => {
    let query = db
      .from('data_sources')
      .select('id,name,url,source_type')
      .order('created_at', { ascending: false })
      .limit(12)
    if (term) query = query.or(`name.ilike.${like(term)},url.ilike.${like(term)}`)
    return query
  })
  return data.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    url: String(r.url),
    sourceType: String(r.source_type),
  }))
}

export async function getSource(id: string): Promise<DataSource | null> {
  const { data } = await run<Row | null>((db) =>
    db.from('data_sources').select('id,name,url,source_type').eq('id', id).maybeSingle(),
  )
  return data
    ? {
        id: String(data.id),
        name: String(data.name),
        url: String(data.url),
        sourceType: String(data.source_type),
      }
    : null
}

export async function createSource(values: {
  name: string
  url: string
  source_type: string
}): Promise<DataSource> {
  const { data } = await run<Row>((db) =>
    db.from('data_sources').insert(values).select('id,name,url,source_type').single(),
  )
  return {
    id: String(data.id),
    name: String(data.name),
    url: String(data.url),
    sourceType: String(data.source_type),
  }
}

/** For the other staff services: the same error handling and admin header. */
export { run as adminRequest }
