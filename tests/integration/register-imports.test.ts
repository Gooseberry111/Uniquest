// @vitest-environment node
/** Universities imported from official registers (supabase/data/registers). */
import type { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, createTestDatabase } from '../helpers/pglite'

const DIR = 'supabase/data/registers'
const FILES = readdirSync(DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort()
const file = (name: string) => readFileSync(`${DIR}/${name}`, 'utf8')
interface Register {
  register: string
  read_on: string
  records: { ref: string; name: string; type: string | null; url: string }[]
}
const data = (code: string) =>
  JSON.parse(readFileSync(`research/registers/data/${code}.json`, 'utf8')) as Register

let db: PGlite
async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows
}
const count = async (sql: string, params: unknown[] = []) =>
  Number((await rows<{ n: number }>(sql, params))[0]!.n)
async function run(name: string) {
  const result = await db.query<{ result: string; n: number }>(file(name))
  return Object.fromEntries(result.rows.map((r) => [r.result, Number(r.n)]))
}

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
}, 120_000)
afterAll(async () => {
  await db.close()
})

describe('register imports', () => {
  it('loads every register file, and only the database owner can run the import', async () => {
    expect(FILES.length).toBeGreaterThan(0)
    for (const name of FILES) {
      const code = name.replace(/\.sql$/, '')
      const { records } = data(code)
      const result = await run(name)
      expect((result.added ?? 0) + (result.kept ?? 0) + (result.updated ?? 0)).toBe(records.length)
      expect(result.added).toBeGreaterThan(0)
    }
    await asAnon(db)
    await expect(
      db.query(`select public.finish_register_import('us-scorecard', current_date)`),
    ).rejects.toThrow(/permission denied/)
    await asSuperuser(db)
  }, 120_000)

  it('publishes each institution with its register entry as the source', async () => {
    const [u] = await rows<{
      name: string
      type: string
      city: string
      status: string
      website: string
      source: string
      url: string
    }>(
      `select u.name, u.institution_type as type, ci.name as city, u.verification_status as status,
              u.website_url as website, s.name as source, s.url
       from public.universities u
       join public.cities ci on ci.id = u.city_id
       join public.data_sources s on s.id = u.source_id
       where u.register_ref = 'us-scorecard:100654'`,
    )
    expect(u).toEqual({
      name: 'Alabama A & M University',
      type: 'public',
      city: 'Normal, Alabama',
      status: 'verified',
      website: 'https://www.aamu.edu',
      source: 'College Scorecard, U.S. Department of Education',
      url: 'https://collegescorecard.ed.gov/school/?100654',
    })
    await asAnon(db)
    expect(
      await count(
        `select count(*) as n from public.search_universities(p_query => 'Alabama A & M')`,
      ),
    ).toBe(1)
    await asSuperuser(db)
  })

  it('leaves records collected by hand alone', async () => {
    // The hand-made list has MIT, which the register lists too.
    const mit = await rows<{ status: string; register_ref: string | null }>(
      `select verification_status as status, register_ref from public.universities
       where public.url_host(website_url) = 'mit.edu'`,
    )
    expect(mit).toEqual([{ status: 'submitted', register_ref: null }])
    expect(
      await count(
        `select count(*) as n from public.universities where name ilike 'Massachusetts Institute of Technology'`,
      ),
    ).toBe(1)
  })

  it('refreshes on a second run, and archives what the register no longer lists', async () => {
    const before = await count(`select count(*) as n from public.universities`)
    const again = await run('us.sql')
    expect(again.added ?? 0).toBe(0)
    expect(again.archived).toBe(0)
    expect(await count(`select count(*) as n from public.universities`)).toBe(before)

    // An editor working on a record: the register leaves it alone.
    await db.exec(
      `update public.universities set verification_status = 'draft', name = 'Edited'
       where register_ref = 'us-scorecard:100663'`,
    )
    const third = await run('us.sql')
    expect(third.kept).toBeGreaterThan(again.kept ?? 0)
    expect(
      (
        await rows(
          `select name from public.universities where register_ref = 'us-scorecard:100663'`,
        )
      )[0],
    ).toEqual({ name: 'Edited' })

    // A later run that no longer lists anything archives the register's records.
    const archived = await count(
      `select public.finish_register_import('us-scorecard', current_date + 1) as n`,
    )
    expect(archived).toBe(data('us').records.length - (third.kept ?? 0))
    await asAnon(db)
    expect(
      await count(
        `select count(*) as n from public.search_universities(p_query => 'Alabama A & M')`,
      ),
    ).toBe(0)
    await asSuperuser(db)
  }, 120_000)

  it('allows a university whose type the register does not state', async () => {
    await db.exec(`select public.import_register_university(
      'united-states', 'test-register:1', 'typeless-college', 'Typeless College', null, null, null,
      null, null, null, 'Test register', 'https://example.org/register/1', current_date)`)
    expect(
      await rows(
        `select institution_type from public.universities where register_ref = 'test-register:1'`,
      ),
    ).toEqual([{ institution_type: null }])
  })
})
