// @vitest-environment node
/** Phase 5 database rules, tested against the real migrations in PGlite. */
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase, loadSqlFixture } from '../helpers/pglite'

let db: PGlite
const ADA = '00000000-0000-0000-0000-00000000000a'
const BEN = '00000000-0000-0000-0000-00000000000b'
const ADMIN = '00000000-0000-0000-0000-00000000000c'

async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows
}
const idOf = async (table: string, column: string, value: string) =>
  (await rows<{ id: string }>(`select id from public.${table} where ${column} = $1`, [value]))[0]!
    .id

interface CandidateRow {
  slug: string
  country_slug: string
  total_count: number
  tuition: { category: string; annual: number; currency: string }[]
  living: { category: string; min: number; city: boolean }[]
  requirements: { level: string; scale: string; minGrade: number }[]
  languages: { test: string; overall: number }[]
  scholarships: { slug: string; nationalityKnown: boolean }[]
}

async function candidates(
  o: { level?: string; subjects?: string[]; countries?: string[]; nationality?: string } = {},
) {
  const ids = async (table: string, slugs: string[] = []) =>
    Promise.all(slugs.map((s) => idOf(table, 'slug', s)))
  return rows<CandidateRow>(`select * from public.match_candidates($1, $2, $3, $4)`, [
    await idOf('degree_levels', 'code', o.level ?? 'master'),
    await ids('subject_categories', o.subjects),
    await ids('countries', o.countries),
    o.nationality ?? null,
  ])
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
  await loadSqlFixture(db, 'catalogue-sample.sql')
  await loadSqlFixture(db, 'matching-sample.sql')
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('candidates', () => {
  it('gives guests every fact the rules need, from published records only', async () => {
    await asAnon(db)
    const found = await candidates({ subjects: ['data-science'], countries: ['germany'] })
    expect(found.map((c) => c.slug)).toEqual(['msc-ds-a', 'msc-se-b'])
    expect(Number(found[0]!.total_count)).toBe(2)
    expect(found[0]).toMatchObject({
      tuition: [{ category: 'international', annual: 6000, currency: 'EUR' }],
      requirements: [
        { level: 'bachelor', scale: 'gpa_4', minGrade: 3 },
        { level: 'bachelor', scale: 'gpa_5', minGrade: 3.5 },
      ],
      languages: [{ test: 'ielts', overall: 6.5 }],
    })
  })

  it('prefers city figures and fills in with the country’s', async () => {
    const [munich] = await candidates({ subjects: ['data-science'] })
    expect(munich!.living).toEqual([
      expect.objectContaining({ category: 'accommodation', min: 600, city: true }),
      expect.objectContaining({ category: 'food', min: 200, city: false }),
    ])
  })

  it('treats a broad area as everything inside it, and no subject as any', async () => {
    const slugs = async (o: Parameters<typeof candidates>[0]) =>
      (await candidates(o)).map((c) => c.slug).sort()
    expect(await slugs({ subjects: ['computing'] })).toEqual(['msc-ds-a', 'msc-se-b'])
    expect(await slugs({ subjects: ['law'] })).toEqual(['llm-b'])
    expect(await slugs({})).toEqual(['llm-b', 'msc-ds-a', 'msc-se-b'])
    expect(await slugs({ level: 'phd' })).toEqual([])
  })

  it('puts the student’s countries first without hiding the others', async () => {
    const found = await candidates({ subjects: ['computing'], countries: ['united-kingdom'] })
    expect(found.map((c) => c.country_slug)).toEqual(['united-kingdom', 'germany'])
  })

  it('lists only scholarships the student’s nationality can get', async () => {
    const forNationality = async (nationality?: string) =>
      (await candidates({ subjects: ['data-science'], nationality }))[0]!.scholarships
    expect(await forNationality('NG')).toEqual([
      expect.objectContaining({ slug: 'test-scholarship', nationalityKnown: true }),
    ])
    expect(await forNationality('GH')).toEqual([])
    expect(await forNationality()).toEqual([
      expect.objectContaining({ slug: 'test-scholarship', nationalityKnown: false }),
    ])
  })

  it('shows staff nothing extra while they browse the site', async () => {
    await asUser(db, ADMIN, 'site')
    const found = await candidates({ subjects: ['data-science'] })
    expect(found.map((c) => c.slug)).not.toContain('msc-hidden')
  })
})

describe('records behind the rules', () => {
  it('refuses requirements that could not be checked', async () => {
    await asSuperuser(db)
    const programme = await idOf('programmes', 'slug', 'msc-hidden')
    const add = (scale: string | null, grade: number | null, minClass: string | null) =>
      db.query(
        `insert into public.admission_requirements (programme_id, description, grade_scale, min_grade, min_class)
         values ($1, 'x', $2, $3, $4)`,
        [programme, scale, grade, minClass],
      )
    await expect(add(null, 3, null)).rejects.toThrow(/minimum_matches_scale/)
    await expect(add('gpa_4', 4.5, null)).rejects.toThrow(/minimum_matches_scale/)
    await expect(add('gpa_4', null, null)).rejects.toThrow(/minimum_matches_scale/)
    await expect(add('other', null, null)).rejects.toThrow(/minimum_matches_scale/)
    await add('uk_honours', null, 'upper_second')
    await expect(
      db.query(
        `insert into public.language_requirements (programme_id, test, min_overall) values ($1, 'ielts', 65)`,
        [programme],
      ),
    ).rejects.toThrow(/minimums_in_range/)
  })

  it('has a dated, sourced rate for every currency', async () => {
    await asAnon(db)
    const missing = await rows(
      `select code from public.currencies c where code <> 'EUR'
         and not exists (select 1 from public.latest_exchange_rates r where r.currency = c.code)`,
    )
    expect(missing).toEqual([])
    const [gbp] = await rows(
      `select rate::float, rate_date::text from public.latest_exchange_rates where currency = 'GBP'`,
    )
    expect(gbp).toEqual({ rate: 0.86, rate_date: '2026-11-20' })
  })

  it('accepts only weights that add up to 100', async () => {
    await asUser(db, ADMIN)
    const set = (value: object) =>
      db.query(`update public.platform_settings set value = $1 where key = 'matching_weights'`, [
        JSON.stringify(value),
      ])
    const ok = { academic: 40, financial: 20, programme: 20, country: 10, other: 10 }
    await set(ok)
    await expect(set({ ...ok, academic: 41 })).rejects.toThrow(/matching_weights_add_up/)
    await expect(set({ ...ok, academic: '40' })).rejects.toThrow(/matching_weights_add_up/)
    await expect(set({ ...ok, academic: -10, financial: 70 })).rejects.toThrow(/add_up/)
    await expect(set({ academic: 100 })).rejects.toThrow(/matching_weights_add_up/)
  })
})

describe('saved searches', () => {
  const WEIGHTS = { academic: 30, financial: 30, programme: 20, country: 10, other: 10 }
  const save = async (title = 'Master’s') => {
    const programme = await idOf('programmes', 'slug', 'msc-ds-a')
    const results = [
      { programme_id: programme, score: 82, eligibility: 'meets', category: 'strong' },
    ]
    const [r] = await rows<{ id: string }>(
      `select public.save_match_session($1, $2, $3, $4) as id`,
      [title, JSON.stringify({ goals: {} }), JSON.stringify(WEIGHTS), JSON.stringify(results)],
    )
    return r!.id
  }

  it('belong to one student only', async () => {
    await asUser(db, ADA, 'site')
    const id = await save()
    expect(await rows(`select score, eligibility from public.match_results`)).toEqual([
      { score: 82, eligibility: 'meets' },
    ])
    for (const other of [BEN, ADMIN]) {
      await asUser(db, other)
      expect(await rows(`select 1 from public.match_sessions`)).toEqual([])
      expect(await rows(`select 1 from public.match_results`)).toEqual([])
      await db.query(`delete from public.match_sessions`)
    }
    const programme = await idOf('programmes', 'slug', 'llm-b')
    await expect(
      db.query(`insert into public.match_results values ($1, $2, 1, 'meets', 'strong')`, [
        id,
        programme,
      ]),
    ).rejects.toThrow(/row-level security/)
    await asAnon(db)
    await expect(db.query(`select 1 from public.match_sessions`)).rejects.toThrow(
      /permission denied/,
    )
    await asUser(db, ADA, 'site')
    expect(await rows(`select 1 from public.match_sessions`)).toHaveLength(1)
  })

  it('stop at 20 and go away with the account', async () => {
    await asUser(db, BEN, 'site')
    for (let i = 0; i < 20; i++) await save(`Search ${i}`)
    await expect(save()).rejects.toThrow(/20 saved searches/)
    await db.query(`select public.delete_my_account()`)
    await asSuperuser(db)
    expect(await rows(`select 1 from public.match_sessions where user_id = $1`, [BEN])).toEqual([])
  })
})

describe('assistant limits', () => {
  const ask = async () => (await rows<{ n: number }>(`select public.use_assistant() as n`))[0]!.n
  const settings = async (value: object) => {
    await asSuperuser(db)
    await db.query(`update public.platform_settings set value = $1 where key = 'assistant'`, [
      JSON.stringify(value),
    ])
  }
  const code = (p: Promise<unknown>) => p.then(() => null).catch((e: { code: string }) => e.code)

  it('is off until switched on, and closed to guests', async () => {
    await asUser(db, ADA, 'site')
    expect(await code(ask())).toBe('UQ001')
    await asAnon(db)
    expect(await code(ask())).toBe('42501')
  })

  it('counts messages per minute, per student and in total', async () => {
    await settings({ enabled: true, per_minute: 2, per_student_per_day: 3, total_per_day: 4 })
    await asUser(db, ADA, 'site')
    expect([await ask(), await ask()]).toEqual([2, 1])
    expect(await code(ask())).toBe('UQ002')

    const age = async (interval: string) => {
      await asSuperuser(db)
      await db.exec(
        `update public.assistant_requests set requested_at = now() - interval '${interval}'`,
      )
    }
    await age('1 hour')
    await asUser(db, ADA, 'site')
    expect(await ask()).toBe(0)
    expect(await code(ask())).toBe('UQ003')

    await asUser(db, ADMIN, 'site')
    expect(await ask()).toBe(2)
    expect(await code(ask())).toBe('UQ004')

    await age('25 hours')
    await asUser(db, ADA, 'site')
    expect(await ask()).toBe(2)
  })

  it('keeps no record anyone can read or reset', async () => {
    await asUser(db, ADMIN)
    for (const sql of ['select * from', 'delete from'])
      await expect(db.query(`${sql} public.assistant_requests`)).rejects.toThrow(
        /permission denied/,
      )
    await asSuperuser(db)
    const columns = await rows<{ column_name: string }>(
      `select column_name from information_schema.columns where table_name = 'assistant_requests' order by 1`,
    )
    expect(columns.map((c) => c.column_name)).toEqual(['id', 'requested_at', 'user_id'])
  })
})
