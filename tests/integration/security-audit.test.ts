// @vitest-environment node
/**
 * Phase 9 security review, as a test that keeps running.
 *
 * It looks at the whole database the migrations build, not at one table, so a
 * table or function added later without protection fails here:
 *   - every table has Row Level Security, every view runs as its caller;
 *   - privileged functions pin their search path;
 *   - guests can run only the functions listed below, and write to nothing;
 *   - students change nothing in the catalogue, and see nobody else's rows.
 * Adding to a list below is a decision: check the function or policy first.
 */
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase, loadSqlFixture } from '../helpers/pglite'

let db: PGlite
type Row = Record<string, unknown>

const ALICE = '00000000-0000-0000-0000-0000000000a1'
const BOB = '00000000-0000-0000-0000-0000000000b2'

async function rows<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}
async function list(sql: string): Promise<string[]> {
  return (await rows<{ v: string }>(sql)).map((r) => r.v)
}

/** Functions a guest may run. Each reads public data or answers about the caller only. */
const GUEST_FUNCTIONS = [
  // Catalogue search and facts, published records only.
  'country_tuition_overview(integer)',
  'list_countries()',
  'living_costs_for(uuid,uuid)',
  'match_candidates(uuid,uuid[],uuid[],text,integer)',
  'platform_stats()',
  'programme_facts(uuid[],text[],text)',
  'search_programmes(text,text[],text[],text[],text[],institution_type[],numeric,numeric,text[],boolean,smallint[],smallint,text,integer,integer)',
  'search_scholarships(text,text[],text[],text[],text[],funding_type[],provider_type[],text,boolean,text,integer,integer)',
  'search_universities(text,text[],text[],text[],text[],institution_type[],numeric,numeric,text[],boolean,smallint[],boolean,smallint,text,integer,integer)',
  'university_facts(text[])',
  // Pure helpers used by checks and policies.
  'grade_is_valid(grading_scale,numeric,text)',
  'is_public(verification_status)',
  'like_pattern(text)',
  'long_date(date)',
  'matching_weights_are_valid(jsonb)',
  'name_key(text)',
  'remind_days_are_valid(smallint[])',
  'student_category_for(text,text)',
  'test_score_is_valid(language_test,numeric)',
  'url_host(text)',
  'whole_number_between(jsonb,numeric,numeric)',
  // About the caller: a guest gets "no".
  'has_permission(text)',
  'has_role(app_role)',
  'in_staff_context()',
  'is_admin()',
  'is_editor()',
  'is_reviewer()',
  'my_roles()',
  // Writes, each with its own guard.
  'report_client_error(text,text,text,text)', // capped, stores nothing personal
  'unsubscribe_emails(uuid)', // needs the secret token from the email
].sort()

/** Functions that run with the owner's rights for signed-in users. Each checks the caller. */
const PRIVILEGED_FUNCTIONS = [
  'activity_log(uuid,text,bigint,integer)',
  'admin_overview()',
  'admin_users(text,app_role,integer,integer)',
  'data_quality_report()',
  'delete_my_account()',
  'email_setup_status()',
  'has_permission(text)',
  'has_role(app_role)',
  'in_staff_context()',
  'is_admin()',
  'is_editor()',
  'is_reviewer()',
  'my_roles()',
  'record_is_editable(text,uuid)',
  'refresh_notifications()',
  'report_client_error(text,text,text,text)',
  'set_access_level(uuid,app_role)',
  'set_client_error_resolved(bigint,boolean)',
  'set_user_role(uuid,app_role,boolean)',
  'staff_activity(integer)',
  'staff_names(uuid[])',
  'transition_record(text,uuid,verification_status,text)',
  'unsubscribe_emails(uuid)',
  'use_assistant()',
].sort()

/** Tables guests may read. Everything else is private to its owner or to staff. */
const PUBLIC_TABLES = [
  'admission_requirements',
  'application_fees',
  'campuses',
  'cities',
  'countries',
  'country_resources',
  'currencies',
  'data_sources',
  'degree_levels',
  'departments',
  'exchange_rates',
  'faculties',
  'language_requirements',
  'living_costs',
  'platform_settings',
  'programme_intakes',
  'programmes',
  'required_documents',
  'scholarship_degree_levels',
  'scholarship_eligibility',
  'scholarship_programmes',
  'scholarship_subjects',
  'scholarships',
  'subject_categories',
  'tuition_fees',
  'universities',
]

let tables: string[]
let userTables: string[]
const firstColumns = new Map<string, string>()
const firstColumn = (table: string) => firstColumns.get(table)!

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  await loadSqlFixture(db, 'catalogue-sample.sql')
  for (const [id, email] of [
    [ALICE, 'alice@example.org'],
    [BOB, 'bob@example.org'],
  ])
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, email])
  tables = await list(
    `select c.relname as v from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1`,
  )
  for (const r of await rows<{ t: string; c: string }>(
    `select distinct on (table_name) table_name as t, column_name as c
     from information_schema.columns
     where table_schema = 'public' and is_identity = 'NO' and is_generated = 'NEVER'
     order by table_name, ordinal_position`,
  ))
    firstColumns.set(r.t, r.c)
  userTables = await list(`select table_name as v from information_schema.columns
    where table_schema = 'public' and column_name = 'user_id'
      and table_name in (select tablename from pg_tables where schemaname = 'public')
    order by 1`)
}, 90_000)

afterAll(async () => {
  await db?.close()
})

describe('structure', () => {
  it('protects every table with Row Level Security', async () => {
    expect(tables.length).toBeGreaterThan(40)
    expect(
      await list(`select c.relname as v from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`),
    ).toEqual([])
  })

  it('runs every view with the rights of the person reading it', async () => {
    expect(
      await list(`select c.relname as v from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('v', 'm')
          and not coalesce('security_invoker=true' = any (c.reloptions), false)`),
    ).toEqual([])
  })

  it('pins the search path of every function that runs with the owner’s rights', async () => {
    expect(
      await list(`select p.oid::regprocedure::text as v from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef
          and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`),
    ).toEqual([])
  })

  it('lets guests run only the listed functions', async () => {
    expect(
      await list(`select regexp_replace(p.oid::regprocedure::text, '^public\\.', '') as v
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
          and has_function_privilege('anon', p.oid, 'execute') order by 1`),
    ).toEqual(GUEST_FUNCTIONS)
  })

  it('lists every function that runs with the owner’s rights for signed-in users', async () => {
    expect(
      await list(`select regexp_replace(p.oid::regprocedure::text, '^public\\.', '') as v
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
          and has_function_privilege('authenticated', p.oid, 'execute') order by 1`),
    ).toEqual(PRIVILEGED_FUNCTIONS)
  })

  it('gives guests no write privilege on any table or view', async () => {
    expect(
      await list(`select c.relname || ' ' || m as v
        from pg_class c join pg_namespace n on n.oid = c.relnamespace,
             unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) m
        where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
          and has_table_privilege('anon', c.oid, m)`),
    ).toEqual([])
  })

  it('has no policy that lets guests write', async () => {
    expect(
      await list(`select tablename || ' ' || policyname as v from pg_policies
        where schemaname = 'public' and cmd <> 'SELECT'
          and roles && array['anon', 'public']::name[]`),
    ).toEqual([])
  })

  it('lets guests read only the public catalogue', async () => {
    expect(
      await list(`select distinct tablename as v from pg_policies
        where schemaname = 'public' and cmd in ('SELECT', 'ALL')
          and roles && array['anon', 'public']::name[] order by 1`),
    ).toEqual(PUBLIC_TABLES)
  })

  it('ties every table holding a person’s data to that person', async () => {
    await asSuperuser(db)
    const personal = userTables
    expect(personal.length).toBeGreaterThan(15)
    // Each read policy on these tables mentions the caller or a staff check.
    expect(
      await list(`select tablename || ': ' || policyname as v from pg_policies
        where schemaname = 'public' and cmd in ('SELECT', 'ALL')
          and tablename = any (array[${personal.map((t) => `'${t}'`).join(',')}])
          and coalesce(qual, '') !~ '(auth\\.uid\\(\\)|is_admin\\(\\)|is_editor\\(\\)|is_reviewer\\(\\)|has_permission|in_staff_context)'`),
    ).toEqual([])
  })
})

describe('behaviour', () => {
  it('refuses every write from a guest', async () => {
    await asAnon(db)
    const accepted: string[] = []
    for (const table of tables) {
      for (const sql of [
        `insert into public.${table} default values`,
        `update public.${table} set ${firstColumn(table)} = ${firstColumn(table)}`,
        `delete from public.${table}`,
      ]) {
        const error = await db.query(sql).then(
          () => null,
          (e: { code?: string }) => e,
        )
        if (error?.code !== '42501') accepted.push(`${sql} (${error?.code ?? 'accepted'})`)
      }
    }
    expect(accepted).toEqual([])
  })

  it('shows guests nothing from the private tables', async () => {
    await asAnon(db)
    const seen: string[] = []
    for (const table of tables.filter((t) => !PUBLIC_TABLES.includes(t))) {
      const count = await db
        .query<{ n: number }>(`select count(*)::int as n from public.${table}`)
        .then(
          (r) => r.rows[0]!.n,
          () => 0,
        )
      if (count > 0) seen.push(table)
    }
    expect(seen).toEqual([])
  })

  it('lets a student change nothing in the catalogue', async () => {
    await asUser(db, ALICE, 'site')
    const changed: string[] = []
    for (const table of PUBLIC_TABLES) {
      const column = firstColumn(table)
      for (const sql of [
        `update public.${table} set ${column} = ${column}`,
        `delete from public.${table}`,
      ]) {
        const affected = await db.query(sql).then(
          (r) => r.affectedRows ?? 0,
          () => 0,
        )
        if (affected > 0) changed.push(`${sql}: ${affected}`)
      }
    }
    expect(changed).toEqual([])
  })

  it('keeps each student’s own rows from the others', async () => {
    await asUser(db, ALICE, 'site')
    await db.query(
      `insert into public.comparisons (user_id, kind, title) values ($1, 'universities', 'Mine')`,
      [ALICE],
    )
    await db.query(
      `insert into public.student_preferences (user_id) values ($1) on conflict do nothing`,
      [ALICE],
    )
    await asUser(db, BOB, 'site')
    const seen: string[] = []
    for (const table of userTables) {
      const n = await db
        .query<{ n: number }>(`select count(*)::int as n from public.${table} where user_id = $1`, [
          ALICE,
        ])
        .then(
          (r) => r.rows[0]!.n,
          () => 0,
        )
      if (n > 0) seen.push(table)
    }
    expect(seen).toEqual([])
    // And Alice still sees her own.
    await asUser(db, ALICE, 'site')
    expect(await rows(`select 1 from public.comparisons where user_id = $1`, [ALICE])).toHaveLength(
      1,
    )
  })
})
