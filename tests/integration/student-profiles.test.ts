// @vitest-environment node
/** Phase 4 student data, tested against the real migrations in PGlite. */
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

let db: PGlite
const ADA = '00000000-0000-0000-0000-00000000000a'
const BEN = '00000000-0000-0000-0000-00000000000b'
const ADMIN = '00000000-0000-0000-0000-00000000000c'

const TABLES = [
  'academic_records',
  'student_preferences',
  'student_preferred_countries',
  'student_preferred_subjects',
  'student_language_scores',
]

async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows
}
const ids = async (sql: string) => (await rows<{ id: string }>(sql)).map((r) => r.id)

async function fillProfile() {
  const countries = await ids(`select id from public.countries where slug in ('ghana', 'canada')`)
  const subjects = await ids(`select id from public.subject_categories where slug = 'data-science'`)
  const [level] = await ids(`select id from public.degree_levels where code = 'master'`)
  await db.query(`select public.save_study_goals($1, $2, $3, 9::smallint, 2027::smallint)`, [
    level,
    countries,
    subjects,
  ])
  await db.query(
    `insert into public.academic_records (qualification_level, grading_scale, grade_value, graduation_year)
     values ('bachelor', 'gpa_5', 4.2, 2025)`,
  )
  await db.query(
    `select public.save_english('taken', '[{"test":"ielts","overall":7.5,"lowest_component":7,"taken_on":null}]')`,
  )
}

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  for (const [id, email] of [
    [ADA, 'ada'],
    [BEN, 'ben'],
    [ADMIN, 'admin'],
  ])
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [
      id,
      `${email}@example.org`,
    ])
  await db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ADMIN])
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('student data', () => {
  it('saves a whole profile for the signed-in student', async () => {
    await asUser(db, ADA, 'site')
    await fillProfile()
    expect(
      await rows(`select intake_month, english_status from public.student_preferences`),
    ).toEqual([{ intake_month: 9, english_status: 'taken' }])
    expect(await rows(`select 1 from public.student_preferred_countries`)).toHaveLength(2)
  })

  it('is invisible to other students, guests and even administrators', async () => {
    for (const other of [
      () => asUser(db, BEN, 'site'),
      () => asUser(db, ADMIN, 'site'),
      () => asUser(db, ADMIN, 'admin'),
    ]) {
      await other()
      for (const t of TABLES) expect(await rows(`select 1 from public.${t}`), t).toHaveLength(0)
    }
    await asAnon(db)
    for (const t of TABLES)
      await expect(db.query(`select 1 from public.${t}`)).rejects.toThrow(/permission denied/)
  })

  it('never reaches the audit log', async () => {
    await asSuperuser(db)
    expect(
      await rows(`select 1 from public.audit_logs where table_name = any ($1)`, [TABLES]),
    ).toEqual([])
  })

  it('cannot be written on someone else’s behalf', async () => {
    await asUser(db, BEN, 'site')
    await expect(
      db.query(
        `insert into public.academic_records (user_id, qualification_level) values ($1, 'master')`,
        [ADA],
      ),
    ).rejects.toThrow(/row-level security|duplicate key/)
    await db.query(`update public.student_preferences set nationality_iso2 = 'NG'`)
    await db.query(`delete from public.student_language_scores`)
    await asUser(db, ADA, 'site')
    expect(await rows(`select nationality_iso2 from public.student_preferences`)).toEqual([
      { nationality_iso2: null },
    ])
    expect(await rows(`select 1 from public.student_language_scores`)).toHaveLength(1)
  })

  it('replaces choices atomically: a bad save changes nothing', async () => {
    await asUser(db, ADA, 'site')
    await expect(
      db.query(`select public.save_study_goals(null, array[gen_random_uuid()], '{}')`),
    ).rejects.toThrow(/foreign key/)
    expect(await rows(`select 1 from public.student_preferred_countries`)).toHaveLength(2)
    const eleven = await ids(`select id from public.countries limit 11`)
    await expect(
      db.query(`select public.save_study_goals(null, $1, '{}')`, [eleven]),
    ).rejects.toThrow(/at most 10/)
  })

  it('accepts a grade only on its own scale', async () => {
    await asUser(db, ADA, 'site')
    const set = (scale: string | null, value: number | null, text: string | null) =>
      db.query(
        `update public.academic_records set grading_scale = $1, grade_value = $2, grade_text = $3`,
        [scale, value, text],
      )
    await expect(set('gpa_4', 4.2, null)).rejects.toThrow(/grade_matches_scale/)
    await expect(set('german', 0.7, null)).rejects.toThrow(/grade_matches_scale/)
    await expect(set(null, 3, null)).rejects.toThrow(/grade_matches_scale/)
    await expect(set('uk_honours', null, 'excellent')).rejects.toThrow(/grade_matches_scale/)
    await set('uk_honours', null, 'upper_second')
    await set('gpa_5', 4.2, null)
  })

  it('checks test scores and budgets', async () => {
    await asUser(db, ADA, 'site')
    await expect(
      db.query(`select public.save_english('taken', '[{"test":"ielts","overall":95}]')`),
    ).rejects.toThrow(/overall_in_range/)
    expect(await rows(`select 1 from public.student_language_scores`)).toHaveLength(1)
    await expect(
      db.query(`update public.student_preferences set max_tuition_per_year = 100`),
    ).rejects.toThrow(/budget_has_currency/)
    await expect(
      db.query(
        `update public.student_preferences set budget_currency = 'EUR', max_tuition_per_year = 9000, max_total_per_year = 5000`,
      ),
    ).rejects.toThrow(/total_covers_tuition/)
  })
})

describe('deleting an account', () => {
  it('removes the sign-in and everything the student saved', async () => {
    await asUser(db, ADA, 'site')
    await db.query(`select public.delete_my_account()`)
    await asSuperuser(db)
    expect(await rows(`select 1 from auth.users where id = $1`, [ADA])).toHaveLength(0)
    for (const t of [...TABLES, 'user_roles'])
      expect(await rows(`select 1 from public.${t} where user_id = $1`, [ADA]), t).toHaveLength(0)
    expect(await rows(`select 1 from auth.users where id = $1`, [BEN])).toHaveLength(1)
  })

  it('is refused for the only administrator and for guests', async () => {
    await asUser(db, ADMIN, 'site')
    await expect(db.query(`select public.delete_my_account()`)).rejects.toThrow(
      /only administrator/,
    )
    await asAnon(db)
    await expect(db.query(`select public.delete_my_account()`)).rejects.toThrow(/permission denied/)
  })
})
