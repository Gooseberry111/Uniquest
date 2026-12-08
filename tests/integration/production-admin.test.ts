// @vitest-environment node
/**
 * Phase 8 administration, tested against the real migrations in PGlite:
 * accounts and access levels, staff activity, the activity log, the data
 * quality report and validated platform settings.
 */
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

let db: PGlite
type Row = Record<string, unknown>

const USERS = {
  student: '00000000-0000-0000-0000-000000000011',
  editor: '00000000-0000-0000-0000-000000000012',
  reviewer: '00000000-0000-0000-0000-000000000013',
  admin: '00000000-0000-0000-0000-000000000014',
  admin2: '00000000-0000-0000-0000-000000000015',
} as const

async function rows<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}
async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T> {
  return (await rows<T>(sql, params))[0] as T
}
async function rejects(sql: string, params: unknown[] = []) {
  return db.query(sql, params).then(
    () => null,
    (e: { code?: string; message: string }) => e,
  )
}

let germany: string
let source: string
let bachelor: string

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  for (const [name, id] of Object.entries(USERS)) {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, created_at) values ($1, $2, $3, $4)`,
      [
        id,
        `${name}@example.org`,
        JSON.stringify({ full_name: `Test ${name}` }),
        `2026-12-0${Object.keys(USERS).indexOf(name) + 1}T10:00:00Z`,
      ],
    )
  }
  await db.exec(`
    insert into public.user_roles (user_id, role) values
      ('${USERS.editor}', 'editor'), ('${USERS.reviewer}', 'reviewer'),
      ('${USERS.admin}', 'admin'), ('${USERS.admin2}', 'admin');
    insert into public.data_sources (name, url, source_type)
      values ('Test source', 'https://source.example.org', 'other');
  `)
  germany = (await one<{ id: string }>(`select id from public.countries where slug = 'germany'`)).id
  source = (await one<{ id: string }>(`select id from public.data_sources limit 1`)).id
  bachelor = (
    await one<{ id: string }>(`select id from public.degree_levels where code = 'bachelor'`)
  ).id
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('accounts', () => {
  it('lets administrators list accounts with their access level, newest first', async () => {
    await asUser(db, USERS.admin)
    const list = await rows<{ email: string; access: string; total: string; full_name: string }>(
      `select * from public.admin_users()`,
    )
    expect(list.map((u) => u.email)).toEqual([
      'admin2@example.org',
      'admin@example.org',
      'reviewer@example.org',
      'editor@example.org',
      'student@example.org',
    ])
    expect(list.find((u) => u.email === 'reviewer@example.org')).toMatchObject({
      access: 'reviewer',
      full_name: 'Test reviewer',
    })
    expect(Number(list[0]!.total)).toBe(5)
  })

  it('searches names and emails, filters by level and pages', async () => {
    await asUser(db, USERS.admin)
    const byName = await rows<{ email: string }>(
      `select email from public.admin_users('TEST EDIT')`,
    )
    expect(byName.map((u) => u.email)).toEqual(['editor@example.org'])
    // % is an ordinary character in a search, not a wildcard.
    expect(await rows(`select * from public.admin_users('%')`)).toHaveLength(0)
    const admins = await rows<{ email: string; total: string }>(
      `select email, total from public.admin_users(null, 'admin', 1, 1)`,
    )
    expect(admins).toEqual([{ email: 'admin@example.org', total: 2 }])
  })

  it('refuses everyone who is not an administrator', async () => {
    for (const who of [USERS.student, USERS.editor, USERS.reviewer]) {
      await asUser(db, who)
      expect((await rejects(`select * from public.admin_users()`))?.code).toBe('42501')
      expect(
        (await rejects(`select public.set_access_level($1, 'admin')`, [USERS.student]))?.code,
      ).toBe('42501')
    }
    await asAnon(db)
    expect(await rejects(`select * from public.admin_users()`)).not.toBeNull()
    // Nobody can call the helper that reads other people's roles.
    await asUser(db, USERS.admin)
    expect(await rejects(`select public.access_level($1)`, [USERS.reviewer])).not.toBeNull()
  })

  it('sets exactly one access level and records who changed it', async () => {
    await asUser(db, USERS.admin)
    await db.query(`select public.set_access_level($1, 'reviewer')`, [USERS.student])
    await asSuperuser(db)
    expect(
      await rows(`select role from public.user_roles where user_id = $1 order by role`, [
        USERS.student,
      ]),
    ).toEqual([{ role: 'student' }, { role: 'reviewer' }])

    await asUser(db, USERS.admin)
    await db.query(`select public.set_access_level($1, 'editor')`, [USERS.student])
    await db.query(`select public.set_access_level($1, 'student')`, [USERS.student])
    await asSuperuser(db)
    expect(
      await rows(`select role from public.user_roles where user_id = $1`, [USERS.student]),
    ).toEqual([{ role: 'student' }])
    const logged = await rows<{ action: string; changed_by: string }>(
      `select action, changed_by from public.audit_logs
        where table_name = 'user_roles' and coalesce(new_data, old_data) ->> 'user_id' = $1
          and changed_by is not null
        order by id`,
      [USERS.student],
    )
    expect(logged.length).toBeGreaterThanOrEqual(4)
    expect(logged.every((l) => l.changed_by === USERS.admin)).toBe(true)
  })

  it('never lets administrators change their own access', async () => {
    await asUser(db, USERS.admin)
    const error = await rejects(`select public.set_access_level($1, 'student')`, [USERS.admin])
    expect(error?.code).toBe('42501')
    expect(error?.message).toMatch(/own access/)
  })

  it('explains an account that no longer exists', async () => {
    await asUser(db, USERS.admin)
    const error = await rejects(`select public.set_access_level($1, 'editor')`, [
      '00000000-0000-0000-0000-000000000099',
    ])
    expect(error?.code).toBe('P0002')
  })

  it('lets one administrator remove another, and the remaining one stays', async () => {
    await asUser(db, USERS.admin)
    await db.query(`select public.set_access_level($1, 'reviewer')`, [USERS.admin2])
    await asUser(db, USERS.admin2)
    // No longer an administrator, so the reply can't be undone from that account.
    expect(
      (await rejects(`select public.set_access_level($1, 'student')`, [USERS.admin]))?.code,
    ).toBe('42501')
    await asUser(db, USERS.admin)
    await db.query(`select public.set_access_level($1, 'admin')`, [USERS.admin2])
  })
})

describe('staff activity and the activity log', () => {
  let university: string

  beforeAll(async () => {
    await asUser(db, USERS.editor)
    university = (
      await one<{ id: string }>(
        `insert into public.universities (slug, name, country_id, institution_type, source_id)
         values ('activity-u', 'Activity University', $1, 'public', $2) returning id`,
        [germany, source],
      )
    ).id
    const programme = await one<{ id: string }>(
      `insert into public.programmes (slug, university_id, title, degree_level_id)
       values ('activity-p', $1, 'Activity Studies', $2) returning id`,
      [university, bachelor],
    )
    await db.query(
      `insert into public.tuition_fees (programme_id, student_category, amount, currency_code, billing_period, academic_year)
       values ($1, 'international', 1000, 'EUR', 'per_year', '2026/27')`,
      [programme.id],
    )
    await db.query(`select public.transition_record('universities', $1, 'submitted')`, [university])
    await asUser(db, USERS.reviewer)
    await db.query(`select public.transition_record('universities', $1, 'verified')`, [university])
  })

  it('counts each staff member’s work', async () => {
    await asUser(db, USERS.admin)
    const staff = await rows<Row>(`select * from public.staff_activity(30)`)
    expect(staff.map((s) => s.email)).not.toContain('student@example.org')
    const editor = staff.find((s) => s.id === USERS.editor)!
    expect(editor).toMatchObject({ access: 'editor', created: 2, submitted: 1, reviewed: 0 })
    expect(Number(editor.changes)).toBeGreaterThanOrEqual(4)
    expect(editor.last_active).not.toBeNull()
    expect(staff.find((s) => s.id === USERS.reviewer)).toMatchObject({ reviewed: 1 })
    await asUser(db, USERS.reviewer)
    expect((await rejects(`select * from public.staff_activity()`))?.code).toBe('42501')
  })

  it('lists changes with names and links, never the stored values', async () => {
    await asSuperuser(db)
    await db.exec(`insert into public.exchange_rates (base_currency, quote_currency, rate, rate_date, source)
      select 'EUR', 'USD', 1.1, current_date - 400, 'test' where exists (select 1 from public.currencies where code = 'USD')
      on conflict do nothing`)
    await asUser(db, USERS.admin)
    const log = await rows<Row>(`select * from public.activity_log()`)
    expect(log.length).toBeGreaterThan(0)
    expect(Object.keys(log[0]!)).not.toContain('new_data')
    expect(log.some((l) => l.table_name === 'exchange_rates')).toBe(false)

    const fee = log.find((l) => l.table_name === 'tuition_fees')!
    expect(fee).toMatchObject({ link_entity: 'programmes', actor_name: 'Test editor' })
    const created = log.find((l) => l.table_name === 'universities' && l.action === 'INSERT')!
    expect(created).toMatchObject({
      label: 'Activity University',
      link_entity: 'universities',
      link_id: university,
    })
    const role = log.find((l) => l.table_name === 'user_roles')!
    expect(String(role.label)).toMatch(/^Test \w+: \w+$/)

    const mine = await rows<Row>(`select * from public.activity_log($1)`, [USERS.reviewer])
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((l) => l.actor_id === USERS.reviewer)).toBe(true)
    const older = await rows<Row>(`select * from public.activity_log(null, null, $1, 2)`, [
      log[0]!.id,
    ])
    expect(older).toHaveLength(2)
    expect(Number(older[0]!.id)).toBeLessThan(Number(log[0]!.id))
    const roles = await rows<Row>(`select * from public.activity_log(null, 'user_roles')`)
    expect(roles.every((l) => l.table_name === 'user_roles')).toBe(true)

    await asUser(db, USERS.editor)
    expect((await rejects(`select * from public.activity_log()`))?.code).toBe('42501')
  })
})

describe('data quality report', () => {
  type Check = {
    check: string
    entity: string
    count: number
    items: { id: string; label: string }[]
  }
  const report = async () =>
    (
      await one<{ r: { checks: Check[]; coverage: Row[]; max_age_days: number } }>(
        `select public.data_quality_report() as r`,
      )
    ).r
  const find = (checks: Check[], check: string, entity: string) =>
    checks.find((c) => c.check === check && c.entity === entity)

  it('finds missing details, likely duplicates and records without a source', async () => {
    await asUser(db, USERS.editor)
    const u = await one<{ id: string }>(
      `insert into public.universities (slug, name, country_id, institution_type)
       values ('quality-u', 'Quality University', $1, 'public') returning id`,
      [germany],
    )
    await db.query(
      `insert into public.universities (slug, name, country_id, institution_type, source_id)
       values ('quality-u-2', 'Quality  university.', $1, 'public', $2)`,
      [germany, source],
    )
    const p = await one<{ id: string }>(
      `insert into public.programmes (slug, university_id, title, degree_level_id, teaching_languages)
       values ('quality-p', $1, 'Data Science', $2, '{English}') returning id`,
      [u.id, bachelor],
    )
    await db.query(
      `insert into public.programme_intakes (programme_id, intake_month, academic_year, application_deadline)
       values ($1, 9, '2024/25', '2024-05-01')`,
      [p.id],
    )

    const { checks, coverage, max_age_days } = await report()
    expect(max_age_days).toBe(365)
    expect(find(checks, 'no_source', 'universities')?.items.map((i) => i.label)).toContain(
      'Quality University',
    )
    expect(
      find(checks, 'duplicate', 'universities')
        ?.items.map((i) => i.label)
        .sort(),
    ).toEqual(['Quality  university.', 'Quality University'])
    expect(find(checks, 'no_fees', 'programmes')?.items.map((i) => i.id)).toContain(p.id)
    expect(find(checks, 'no_deadline_ahead', 'programmes')?.items).toContainEqual(
      expect.objectContaining({ id: p.id, detail: '2024-05-01' }),
    )
    expect(find(checks, 'no_english', 'programmes')?.items.map((i) => i.id)).toContain(p.id)
    expect(find(checks, 'no_intake', 'programmes')?.items.map((i) => i.id)).not.toContain(p.id)
    // Countries are listed only while they have no living costs.
    const noCosts = find(checks, 'no_living_costs', 'countries')?.items.map((i) => i.label) ?? []
    expect(noCosts).not.toContain('Germany')
    const germanyCoverage = coverage.find((c) => c.slug === 'germany')
    expect(germanyCoverage).toMatchObject({
      country: 'Germany',
      universities: 1,
      living_costs: true,
    })
    expect(
      coverage
        .filter((c) => !c.living_costs)
        .map((c) => c.country)
        .sort(),
    ).toEqual([...noCosts].sort())
  })

  it('leaves archived records out', async () => {
    await asSuperuser(db)
    await db.exec(
      `update public.universities set verification_status = 'archived' where slug = 'quality-u-2'`,
    )
    await asUser(db, USERS.editor)
    expect(find((await report()).checks, 'duplicate', 'universities')).toBeUndefined()
  })

  it('is for staff only', async () => {
    await asUser(db, USERS.student)
    expect((await rejects(`select public.data_quality_report()`))?.code).toBe('42501')
  })
})

describe('platform settings', () => {
  const update = (key: string, value: unknown) =>
    db.query(`update public.platform_settings set value = $2::jsonb where key = $1 returning key`, [
      key,
      JSON.stringify(value),
    ])
  const message = async (key: string, value: unknown) =>
    (await update(key, value).then(
      () => null,
      (e: { message: string }) => e.message,
    )) as string | null

  it('saves valid values and records who saved them', async () => {
    await asUser(db, USERS.admin)
    const weights = { academic: 40, financial: 20, programme: 20, country: 10, other: 10 }
    expect((await update('matching_weights', weights)).rows).toHaveLength(1)
    await update('verification_max_age_days', 180)
    await asSuperuser(db)
    expect(
      await one(
        `select value, updated_by from public.platform_settings where key = 'matching_weights'`,
      ),
    ).toEqual({ value: weights, updated_by: USERS.admin })
  })

  it('explains values that would break the site', async () => {
    await asUser(db, USERS.admin)
    expect(
      await message('matching_weights', {
        academic: 50,
        financial: 30,
        programme: 20,
        country: 10,
        other: 10,
      }),
    ).toMatch(/add up to 100/)
    expect(await message('verification_max_age_days', 10)).toMatch(/between 30 and 1095/)
    expect(await message('verification_max_age_days', 90.5)).toMatch(/whole number/)
    const assistant = { enabled: true, per_minute: 6, per_student_per_day: 40, total_per_day: 1000 }
    expect(await message('assistant', { ...assistant, enabled: 'yes' })).toMatch(/on or off/)
    expect(await message('assistant', { ...assistant, per_minute: 0 })).toMatch(/per minute/)
    expect(await message('assistant', assistant)).toBeNull()

    const emails = { enabled: false, from: '', site_url: '' }
    expect(await message('notification_emails', { ...emails, enabled: true })).toMatch(
      /before turning emails on/,
    )
    expect(await message('notification_emails', { ...emails, from: 'not an address' })).toMatch(
      /sender/,
    )
    expect(await message('notification_emails', { ...emails, site_url: 'uniquest.app' })).toMatch(
      /https/,
    )
    expect(
      await message('notification_emails', {
        enabled: true,
        from: 'Uniquest <hello@uniquest.app>',
        site_url: 'https://uniquest.app',
      }),
    ).toBeNull()
  })

  it('keeps who may read a setting, and never deletes one', async () => {
    await asUser(db, USERS.admin)
    await db.query(
      `update public.platform_settings set is_public = false, description = 'x' where key = 'matching_weights'`,
    )
    expect(
      await one(
        `select is_public, description <> 'x' as kept from public.platform_settings where key = 'matching_weights'`,
      ),
    ).toEqual({ is_public: true, kept: true })
    expect(
      await rejects(`delete from public.platform_settings where key = 'assistant'`),
    ).toMatchObject({ code: '42501' })
  })

  it('lets only administrators change settings', async () => {
    await asUser(db, USERS.reviewer, 'admin')
    expect((await update('verification_max_age_days', 400)).rows).toHaveLength(0)
  })

  it('reports email setup without revealing anything', async () => {
    await asUser(db, USERS.admin)
    expect((await one<{ s: Row }>(`select public.email_setup_status() as s`)).s).toEqual({
      key_stored: false,
      schedule_active: false,
    })
    await asUser(db, USERS.editor)
    expect((await rejects(`select public.email_setup_status()`))?.code).toBe('42501')
  })
})
