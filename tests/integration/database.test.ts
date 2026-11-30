// @vitest-environment node
/**
 * Runs the real Supabase migrations in PGlite (Postgres compiled to WASM) and
 * checks Row Level Security plus every discovery function as a guest (anon).
 */
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
let db: PGlite

type Row = Record<string, unknown>
async function rows<T = Row>(sql: string): Promise<T[]> {
  return (await db.query<T>(sql)).rows
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } })
  // Roles and schema that Supabase provides out of the box.
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema extensions;
    grant usage on schema extensions to anon, authenticated;
  `)
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), 'utf8'))
  }
  await db.exec(readFileSync(join(ROOT, 'tests', 'fixtures', 'catalogue-sample.sql'), 'utf8'))
  await db.exec('set role anon')
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('reference data', () => {
  it('seeds the 31 launch countries across 6 regions, degree levels and subjects', async () => {
    const [stats] = await rows<{ countries: number }>('select * from public.platform_stats()')
    expect(Number(stats!.countries)).toBe(31)
    const regions = await rows<{ region: string }>(
      'select distinct region from public.countries order by region',
    )
    expect(regions.map((r) => r.region)).toEqual([
      'Africa',
      'Asia',
      'Europe',
      'Middle East',
      'North America',
      'Oceania',
    ])
    const levels = await rows<{ code: string }>(
      'select code from public.degree_levels order by sort_order',
    )
    expect(levels.map((l) => l.code)).toEqual(['bachelor', 'master', 'phd'])
    const [{ n }] = (await rows<{ n: number }>(
      'select count(*)::int as n from public.subject_categories',
    )) as [{ n: number }]
    expect(n).toBeGreaterThan(20)
  })
})

describe('row level security (guest)', () => {
  it('hides draft universities and programmes', async () => {
    const unis = await rows<{ slug: string }>('select slug from public.universities order by slug')
    expect(unis.map((u) => u.slug)).toEqual(['test-uni-a', 'test-uni-b'])
    const progs = await rows<{ slug: string }>('select slug from public.programmes order by slug')
    expect(progs.map((p) => p.slug)).not.toContain('draft-prog')
  })

  it('blocks every write', async () => {
    await expect(
      db.exec(
        `insert into public.countries (slug, iso2, name, currency_code) values ('x', 'XX', 'X', 'EUR')`,
      ),
    ).rejects.toThrow(/permission denied/)
    await expect(db.exec(`update public.universities set name = 'Hacked'`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(db.exec(`delete from public.scholarships`)).rejects.toThrow(/permission denied/)
  })
})

describe('programme_annual_tuition', () => {
  it('annualises fees honestly and converts with the latest dated rate', async () => {
    const r = await rows<Row>(
      `select billing_period, academic_year, annual_amount, annual_amount_eur, fx_rate_date
         from public.programme_annual_tuition order by billing_period`,
    )
    const semester = r.find((x) => x.billing_period === 'per_semester')!
    expect(Number(semester.annual_amount)).toBe(6000)
    expect(Number(semester.annual_amount_eur)).toBe(6000)
    const total = r.find((x) => x.billing_period === 'total_programme')!
    // £86,000 over a 36 month programme = £28,666.67 per year, then / 0.86 (latest rate).
    expect(Number(total.annual_amount)).toBeCloseTo(28666.67, 2)
    expect(Number(total.annual_amount_eur)).toBeCloseTo(33333.34, 1)
    // The older 2025/26 fee for the same programme is ignored.
    expect(total.academic_year).toBe('2026/27')
  })
})

describe('search_universities', () => {
  it('returns visible universities with aggregates and a total count', async () => {
    const r = await rows<Row>(
      'select slug, programme_count, min_annual_tuition_eur, has_scholarships, total_count from public.search_universities()',
    )
    expect(r).toHaveLength(2)
    const a = r.find((x) => x.slug === 'test-uni-a')!
    expect(Number(a.programme_count)).toBe(1)
    expect(Number(a.min_annual_tuition_eur)).toBe(6000)
    expect(a.has_scholarships).toBe(true)
    expect(Number(a.total_count)).toBe(2)
  })

  it('matches text across names, cities and programme titles', async () => {
    expect(
      (await rows<Row>(`select slug from public.search_universities(p_query => 'munich')`)).map(
        (x) => x.slug,
      ),
    ).toEqual(['test-uni-a'])
    expect(
      (await rows<Row>(`select slug from public.search_universities(p_query => 'data')`)).map(
        (x) => x.slug,
      ),
    ).toEqual(['test-uni-a'])
  })

  it('treats LIKE wildcards in user input literally', async () => {
    expect(await rows(`select slug from public.search_universities(p_query => '%')`)).toHaveLength(
      0,
    )
    expect(await rows(`select slug from public.search_universities(p_query => '_')`)).toHaveLength(
      0,
    )
  })

  it('includes child subjects when a parent subject is selected', async () => {
    const r = await rows<Row>(
      `select slug from public.search_universities(p_subjects => '{computing}', p_degree_levels => '{master}')`,
    )
    expect(r.map((x) => x.slug)).toEqual(['test-uni-a'])
  })

  it('filters and sorts by comparable tuition, nulls last', async () => {
    expect(
      (await rows<Row>(`select slug from public.search_universities(p_tuition_max => 10000)`)).map(
        (x) => x.slug,
      ),
    ).toEqual(['test-uni-a'])
    const desc = await rows<Row>(
      `select slug from public.search_universities(p_sort => 'tuition_desc')`,
    )
    expect(desc.map((x) => x.slug)).toEqual(['test-uni-b', 'test-uni-a'])
  })

  it('paginates while reporting the full total', async () => {
    const r = await rows<Row>(
      `select slug, total_count from public.search_universities(p_limit => 1, p_offset => 1)`,
    )
    expect(r).toHaveLength(1)
    expect(Number(r[0]!.total_count)).toBe(2)
  })
})

describe('search_programmes', () => {
  it('returns original-currency tuition plus intakes and the next deadline', async () => {
    const r = await rows<Row>(
      `select slug, tuition_amount, tuition_currency, intake_months, next_deadline from public.search_programmes() order by slug`,
    )
    expect(r.map((x) => x.slug)).toEqual(['bsc-cs-b', 'msc-ds-a'])
    const msc = r[1]!
    expect(Number(msc.tuition_amount)).toBe(3000)
    expect(msc.tuition_currency).toBe('EUR')
    expect(msc.intake_months).toEqual([10])
  })

  it('filters by intake month', async () => {
    const r = await rows<Row>(
      `select slug from public.search_programmes(p_intake_months => '{10}')`,
    )
    expect(r.map((x) => x.slug)).toEqual(['msc-ds-a'])
  })
})

describe('search_scholarships', () => {
  it('respects nationality eligibility', async () => {
    expect(
      await rows(`select slug from public.search_scholarships(p_nationality => 'ng')`),
    ).toHaveLength(1)
    expect(
      await rows(`select slug from public.search_scholarships(p_nationality => 'GH')`),
    ).toHaveLength(0)
  })

  it('resolves the study country through the university', async () => {
    const [s] = await rows<Row>(
      `select country_name, university_name from public.search_scholarships()`,
    )
    expect(s).toMatchObject({ country_name: 'Germany', university_name: 'Test University A' })
  })
})

describe('overview functions', () => {
  it('counts records per country', async () => {
    const r = await rows<Row>(
      `select slug, university_count from public.list_countries() where slug in ('germany', 'france')`,
    )
    expect(Object.fromEntries(r.map((x) => [x.slug, Number(x.university_count)]))).toEqual({
      germany: 1,
      france: 0,
    })
  })

  it('only summarises tuition where enough samples exist', async () => {
    expect(await rows('select * from public.country_tuition_overview()')).toHaveLength(0)
    expect(await rows('select * from public.country_tuition_overview(1)')).toHaveLength(2)
  })
})
