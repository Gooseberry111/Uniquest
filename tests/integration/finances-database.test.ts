// @vitest-environment node
/** Phase 6 database rules, tested against the real migrations in PGlite. */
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
const value = async <T>(sql: string, params: unknown[] = []) =>
  (await rows<{ v: T }>(`select ${sql} as v`, params))[0]!.v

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

describe('exchange rates', () => {
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
  const store = (rates: object[]) =>
    value<number>(`public.store_exchange_rates($1, 'test')`, [JSON.stringify(rates)])
  const rate = (o: object) => ({ date: day(0), base: 'EUR', quote: 'CHF', rate: 0.92, ...o })

  it('keeps only believable rates', async () => {
    await asSuperuser(db)
    expect(
      await store([
        rate({ quote: 'XXX' }),
        rate({ base: 'USD' }),
        rate({ quote: 'EUR', rate: 1 }),
        rate({ rate: 0 }),
        rate({ rate: 9.2 }),
        rate({ rate: 0.09 }),
        rate({ date: day(3) }),
        rate({ date: day(-40) }),
      ]),
    ).toBe(0)
    expect(await store([rate({})])).toBe(1)
    expect(await store([rate({ rate: 0.93 })])).toBe(0)
    const [chf] = await rows(
      `select rate::float, source from public.latest_exchange_rates where currency = 'CHF'`,
    )
    expect(chf).toEqual({ rate: 0.92, source: 'test' })
  })

  it('collects every source, survives a broken one and follows the dollar pegs', async () => {
    await asSuperuser(db)
    await db.exec(`
      create function extensions.http_get(url text, out status integer, out content text)
      language plpgsql as $$
      begin
        status := 200;
        if url like '%providers=ECB' then
          content := '[{"date":"${day(0)}","base":"EUR","quote":"USD","rate":1.1},
                       {"date":"${day(0)}","base":"EUR","quote":"SEK","rate":11.3}]';
        elsif url like '%providers=BOG&quotes=GHS' then
          content := '[{"date":"${day(0)}","base":"EUR","quote":"GHS","rate":12.9}]';
        elsif url like '%providers=CBK%' then
          status := 503; content := 'down';
        else
          content := '<html>not json</html>';
        end if;
      end $$;`)
    // USD, SEK and GHS, plus AED and QAR through the dollar.
    expect(await value(`public.refresh_exchange_rates()`)).toBe(5)
    expect(await value(`public.refresh_exchange_rates()`)).toBe(0)
    const [aed] = await rows(
      `select rate::float from public.latest_exchange_rates where currency = 'AED'`,
    )
    expect(aed).toEqual({ rate: 4.0398 })
    const [kes] = await rows(
      `select rate::float from public.latest_exchange_rates where currency = 'KES'`,
    )
    expect(kes).toEqual({ rate: 141.3 })
  })

  it('cannot be changed through the API', async () => {
    for (const enter of [
      () => asAnon(db),
      () => asUser(db, ADA, 'site'),
      () => asUser(db, ADMIN),
    ]) {
      await enter()
      await expect(db.query(`select public.refresh_exchange_rates()`)).rejects.toThrow(/permission/)
      await expect(store([rate({})])).rejects.toThrow(/permission denied/)
    }
  })
})

describe('facts', () => {
  it('gives the same record to matching, comparison and the calculator', async () => {
    await asAnon(db)
    const [p] = await rows<Record<string, unknown>>(
      `select * from public.programme_facts(null, '{msc-ds-a,msc-hidden}')`,
    )
    expect(p).toMatchObject({
      slug: 'msc-ds-a',
      degree_level_code: 'master',
      tuition: [{ amount: 3000, annual: 6000, period: 'per_semester', status: 'verified' }],
    })
    expect(p!.living).toEqual([
      expect.objectContaining({ category: 'accommodation', city: true, source: 'Test source' }),
      expect.objectContaining({ category: 'food', city: false }),
    ])
    expect(await rows(`select 1 from public.programme_facts(null, '{msc-hidden}')`)).toEqual([])
  })

  it('sums up published universities', async () => {
    const found = await rows(
      `select slug, programme_count::int, degree_levels, min_annual_tuition_eur::float as low,
              scholarship_count::int, intake_months
       from public.university_facts('{test-uni-a,test-uni-b,draft-uni}') order by slug`,
    )
    expect(found).toEqual([
      {
        slug: 'test-uni-a',
        programme_count: 1,
        degree_levels: ['master'],
        low: 6000,
        scholarship_count: 1,
        intake_months: [10],
      },
      expect.objectContaining({ slug: 'test-uni-b', programme_count: 3, scholarship_count: 0 }),
    ])
  })
})

describe('financial plans', () => {
  const item = (o: object = {}) => ({
    category: 'tuition',
    amount: 3000,
    currency_code: 'EUR',
    period: 'semester',
    origin: 'record',
    ...o,
  })
  const save = (items: object[], id: string | null = null, programme = 'msc-ds-a') =>
    value<string>(
      `public.save_financial_plan($1, 'Munich', 'germany', 'test-uni-a', $2, 'international', 24::smallint, 'USD', $3)`,
      [id, programme, JSON.stringify(items)],
    )

  it('are saved whole or not at all', async () => {
    await asUser(db, ADA, 'site')
    const id = await save([item(), item({ category: 'food', amount: 250, period: 'month' })])
    await expect(save([item(), item({ category: 'food', amount: -1 })], id)).rejects.toThrow(
      /check/,
    )
    expect(await rows(`select 1 from public.financial_plan_items`)).toHaveLength(2)
    await save([item({ amount: 3100 })], id)
    expect(await rows(`select amount::float from public.financial_plan_items`)).toEqual([
      { amount: 3100 },
    ])
    expect(await rows(`select 1 from public.financial_plans`)).toHaveLength(1)
  })

  it('refuse periods that would count a cost wrongly', async () => {
    for (const wrong of [
      item({ period: 'month' }),
      item({ category: 'food', period: 'programme' }),
      item({ category: 'visa', period: 'year' }),
      item({ category: 'other_yearly', period: 'once' }),
    ])
      await expect(save([wrong])).rejects.toThrow(/period_fits_category/)
  })

  it('cannot point at unpublished programmes', async () => {
    const id = await save([item()], null, 'msc-hidden')
    expect(
      await rows(`select programme_id from public.financial_plans where id = $1`, [id]),
    ).toEqual([{ programme_id: null }])
  })

  it('belong to one student only', async () => {
    const [mine] = await rows<{ id: string }>(`select id from public.financial_plans limit 1`)
    for (const other of [BEN, ADMIN]) {
      await asUser(db, other)
      expect(await rows(`select 1 from public.financial_plans`)).toEqual([])
      expect(await rows(`select 1 from public.financial_plan_items`)).toEqual([])
      await expect(save([item()], mine!.id)).rejects.toThrow(/no longer exists/)
      await expect(
        db.query(
          `insert into public.financial_plan_items values ($1, 'visa', 1, 'EUR', 'once', 'own')`,
          [mine!.id],
        ),
      ).rejects.toThrow(/row-level security/)
    }
    await asAnon(db)
    await expect(db.query(`select 1 from public.financial_plans`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(save([item()])).rejects.toThrow(/permission denied/)
  })
})

describe('saved comparisons', () => {
  const save = (kind: string, slugs: string[]) =>
    value<string>(`public.save_comparison($1, 'Mine', $2)`, [kind, slugs])

  it('keep two to four published items in order', async () => {
    await asUser(db, ADA, 'site')
    const id = await save('programmes', ['msc-se-b', 'msc-ds-a'])
    expect(
      await rows(
        `select p.slug from public.comparison_items i join public.programmes p on p.id = i.programme_id
         where i.comparison_id = $1 order by i.position`,
        [id],
      ),
    ).toEqual([{ slug: 'msc-se-b' }, { slug: 'msc-ds-a' }])
    await save('universities', ['test-uni-a', 'test-uni-b'])
    await expect(save('programmes', ['msc-ds-a'])).rejects.toThrow(/two to four/)
    await expect(save('programmes', ['msc-ds-a', 'msc-ds-a'])).rejects.toThrow(/unique/)
    await expect(save('programmes', ['msc-ds-a', 'msc-hidden'])).rejects.toThrow(
      /no longer published/,
    )
    expect(await rows(`select 1 from public.comparisons`)).toHaveLength(2)
  })

  it('are private, limited and deleted with the account', async () => {
    await asUser(db, BEN, 'site')
    expect(await rows(`select 1 from public.comparison_items`)).toEqual([])
    for (let i = 0; i < 20; i++) await save('universities', ['test-uni-a', 'test-uni-b'])
    await expect(save('universities', ['test-uni-a', 'test-uni-b'])).rejects.toThrow(
      /keep 20 comparisons/,
    )
    await db.query(`select public.delete_my_account()`)
    await asSuperuser(db)
    expect(await rows(`select 1 from public.comparisons where user_id = $1`, [BEN])).toEqual([])
  })
})
