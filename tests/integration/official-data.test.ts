// @vitest-environment node
/** The collected living costs and programmes, as loaded by the real migrations. */
import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { describeNationalities } from '@/features/discovery/nationalities'
import { listNationalities } from '@/lib/flags'
import { costsFor } from '@/utils/living'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

interface Programme {
  slug: string
  url: string
  fees?: object[]
  intakes?: object[]
  requirements?: object[]
  english?: object[]
  applicationFees?: object[]
  proof: Record<string, string[]>
}
interface Living {
  country: string
  city?: string
  costs: Record<string, number[]>
  proof: string[]
}
interface Scholarship {
  slug: string
  nationalities: 'all' | { only: string[] } | { except: string[] }
  proof: Record<string, string[]>
}
const read = <T>(name: string) => JSON.parse(readFileSync(`research/${name}.json`, 'utf8')) as T[]
const programmes = read<Programme>('programmes')
const living = read<Living>('living-costs')
const scholarships = read<Scholarship>('scholarships')
const ADMIN = '00000000-0000-0000-0000-00000000000c'

let db: PGlite
async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows
}
const count = async (sql: string) => Number((await rows<{ n: number }>(sql))[0]!.n)
const livingFor = async (country: string, city: string | null = null) =>
  (
    await rows<{ v: { category: string; min: number; city: boolean }[] }>(
      `select public.living_costs_for(c.id, (select id from public.cities where country_id = c.id and slug = $2)) as v
       from public.countries c where c.slug = $1`,
      [country, city],
    )
  )[0]!.v

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  await db.query(`insert into auth.users (id, email) values ($1, 'admin@example.org')`, [ADMIN])
  await db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ADMIN])
}, 60_000)
afterAll(async () => {
  await db?.close()
})

describe('collected data', () => {
  it('has an official page and proof for every entry', () => {
    for (const p of [...programmes, ...scholarships]) {
      expect(Object.keys(p.proof).length, p.slug).toBeGreaterThan(0)
      expect(Object.values(p.proof).flat().length, p.slug).toBeGreaterThan(0)
    }
    for (const l of living) expect(l.proof.length, l.country).toBeGreaterThan(0)
  })

  it('is loaded completely, once', async () => {
    await asSuperuser(db)
    const total = (key: keyof Programme) =>
      programmes.reduce((n, p) => n + ((p[key] as object[] | undefined)?.length ?? 0), 0)
    const expected = {
      programmes: programmes.length,
      tuition_fees: total('fees'),
      programme_intakes: total('intakes'),
      admission_requirements: total('requirements'),
      language_requirements: total('english'),
      application_fees: total('applicationFees'),
      living_costs: living.reduce((n, l) => n + Object.keys(l.costs).length, 0),
    }
    const check = async () => {
      for (const [table, n] of Object.entries(expected))
        expect(await count(`select count(*) as n from public.${table}`), table).toBe(n)
    }
    await check()
    await db.exec(readFileSync('supabase/migrations/20261204180100_official_data.sql', 'utf8'))
    await check()
  })

  it('keeps programmes hidden until a reviewer publishes them with their university', async () => {
    await asAnon(db)
    expect(await count(`select count(*) as n from public.programmes`)).toBe(0)
    expect(await count(`select count(*) as n from public.living_costs`)).toBeGreaterThan(50)

    await asUser(db, ADMIN)
    await db.exec(`
      select public.transition_record('universities', id, 'verified') from public.universities
        where verification_status = 'submitted';
      select public.transition_record('programmes', id, 'verified') from public.programmes;`)
    await asAnon(db)
    expect(await count(`select count(*) as n from public.programmes`)).toBe(programmes.length)
    const [kth] = await rows(
      `select f.tuition, f.languages from public.programme_facts(null, '{kth-msc-computer-science}') f`,
    )
    expect(kth).toMatchObject({
      tuition: [{ amount: 385000, annual: 192500, currency: 'SEK', status: 'verified' }],
      languages: [{ test: 'ielts', overall: 6.5 }],
    })
  })

  it('can be compared in euros throughout', async () => {
    const missing = await rows(
      `select programme_id from public.programme_annual_tuition
       where annual_amount is not null and annual_amount_eur is null`,
    )
    expect(missing).toEqual([])
    // Nothing that looks like a slipped decimal point.
    const odd = await rows(
      `select p.slug, t.annual_amount_eur from public.programme_annual_tuition t
       join public.programmes p on p.id = t.programme_id
       where t.student_category = 'international' and t.annual_amount_eur not between 1000 and 80000`,
    )
    expect(odd).toEqual([])
    const strange = await rows(
      `select c.slug, sum(l.monthly_min / coalesce(r.rate, 1)) as eur from public.living_costs l
       join public.countries c on c.id = l.country_id
       left join public.latest_exchange_rates r on r.currency = l.currency_code
       where l.category in ('total', 'accommodation', 'food')
       group by c.slug, l.city_id having sum(l.monthly_min / coalesce(r.rate, 1)) not between 200 and 3000`,
    )
    expect(strange).toEqual([])
  })
})

describe('scholarships', () => {
  const eligible = async (slug: string) =>
    (
      await rows<{ n: string }>(
        `select e.nationality_iso2::text as n from public.scholarship_eligibility e
         join public.scholarships s on s.id = e.scholarship_id where s.slug = $1 order by 1`,
        [slug],
      )
    ).map((r) => r.n)

  it('are loaded completely, once, and stay hidden until they are published', async () => {
    await asSuperuser(db)
    const check = async () => {
      expect(await count(`select count(*) as n from public.scholarships`)).toBe(scholarships.length)
      expect(
        await count(`select count(*) as n from public.scholarships s where not exists
          (select 1 from public.scholarship_degree_levels l where l.scholarship_id = s.id)`),
      ).toBe(0)
      return count(`select count(*) as n from public.scholarship_eligibility`)
    }
    const before = await check()
    await db.exec(
      readFileSync('supabase/migrations/20261205110100_official_scholarships.sql', 'utf8'),
    )
    expect(await check()).toBe(before)
    await asAnon(db)
    expect(await count(`select count(*) as n from public.scholarships`)).toBe(0)
  })

  it('say who may apply, with the nationalities the app offers', async () => {
    const nations = JSON.parse(readFileSync('research/nationalities.json', 'utf8')) as {
      codes: Record<string, string>
    }
    expect(Object.keys(nations.codes).sort()).toEqual(
      listNationalities()
        .map((n) => n.iso2)
        .sort(),
    )
    await asSuperuser(db)
    expect(
      await count(`select count(*) as n from public.scholarships s
      where s.open_to_all_nationalities = exists (
        select 1 from public.scholarship_eligibility e where e.scholarship_id = s.id)`),
    ).toBe(0)

    const kth = await eligible('kth-scholarship')
    expect(kth).toEqual(expect.arrayContaining(['GH', 'GB', 'US', 'IN']))
    for (const c of ['SE', 'NO', 'CH', 'GP']) expect(kth).not.toContain(c)
    expect(describeNationalities(kth)).toEqual({ kind: 'except', exceptEea: true, codes: ['CH'] })
    expect(describeNationalities(await eligible('gates-cambridge'))).toEqual({
      kind: 'except',
      exceptEea: false,
      codes: ['GB'],
    })
    expect(await eligible('mandela-rhodes-scholarship')).toHaveLength(54)
    expect((await eligible('si-global-professionals')).length).toBe(34)
    expect(describeNationalities(await eligible('si-global-professionals')).kind).toBe('only')
  })

  it('count for a programme only when they are open and meant for it', async () => {
    await asUser(db, ADMIN)
    await db.exec(
      `select public.transition_record('scholarships', id, 'verified') from public.scholarships`,
    )
    await asSuperuser(db)
    // Dates relative to today, so this also holds next year.
    await db.exec(`
      update public.scholarships set application_deadline = current_date + 30 where slug = 'kth-scholarship';
      update public.scholarships set application_deadline = current_date - 1
        where slug in ('leiden-excellence-scholarship', 'lester-b-pearson-toronto')`)
    await asAnon(db)
    const funded = (
      await rows<{ slug: string }>(
        `select slug from public.search_programmes(p_has_scholarship => true, p_limit => 50)`,
      )
    ).map((r) => r.slug)
    expect(funded).toContain('kth-msc-computer-science')
    expect(funded).toContain('tum-bsc-aerospace')
    // Closed, for another degree, or for the provider's own programme.
    expect(funded).not.toContain('leiden-msc-computer-science')
    expect(funded).not.toContain('toronto-master-health-informatics')
    expect(funded).not.toContain('tsinghua-master-of-finance')

    const list = await rows<{ slug: string; closed: boolean }>(
      `select slug, coalesce(application_deadline < current_date, false) as closed
       from public.search_scholarships(p_limit => 50)`,
    )
    const firstClosed = list.findIndex((s) => s.closed)
    expect(firstClosed).toBeGreaterThan(0)
    expect(list.slice(firstClosed).every((s) => s.closed)).toBe(true)
    const forGhana = (
      await rows<{ slug: string }>(
        `select slug from public.search_scholarships(p_nationality => 'GH', p_limit => 50)`,
      )
    ).map((r) => r.slug)
    expect(forGhana).toContain('anders-wall-scholarship-uppsala')
    expect(forGhana).not.toContain('si-global-professionals')
  })
})

describe('living costs of a place', () => {
  const kinds = async (country: string, city?: string) =>
    (await livingFor(country, city)).map((l) => `${l.city ? 'city' : 'country'} ${l.category}`)

  it('uses a city’s own complete figures alone', async () => {
    expect(await kinds('norway', 'trondheim')).toEqual([
      'city accommodation',
      'city food',
      'city transport',
    ])
    expect(await kinds('finland', 'helsinki')).toEqual(['city total'])
    expect(await kinds('norway', 'oslo')).toEqual(['country total'])
    expect(await kinds('sweden', 'lund')).toContain('country food')
  })

  it('never adds a total to its parts, in the database or the app', async () => {
    const c = (category: string, cityName: string | null) => ({ category, cityName }) as never
    const national = [c('total', null), c('transport', null)]
    const names = (list: { category: string }[]) => list.map((x) => x.category)
    expect(names(costsFor(national, null))).toEqual(['total'])
    expect(names(costsFor([...national, c('accommodation', 'X'), c('food', 'X')], 'X'))).toEqual([
      'accommodation',
      'food',
    ])
    expect(names(costsFor([...national, c('accommodation', 'X')], 'X'))).toEqual(['total'])
    expect(names(costsFor([c('accommodation', 'X')], 'X'))).toEqual(['accommodation'])
    expect(names(costsFor([c('total', 'X')], 'Y'))).toEqual([])
  })
})
