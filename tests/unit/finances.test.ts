import { beforeEach, describe, expect, it } from 'vitest'
import { lowest, monthlyLiving } from '@/features/comparison/rows'
import { readSlugs, selection } from '@/features/comparison/selection'
import type { ProgrammeFacts } from '@/features/facts/types'
import {
  livingItems,
  programmeItems,
  recordedCost,
  spread,
  summarise,
  type CostItem,
} from '@/features/finances/costs'
import { formatRate, isStale, rateBetween, type Rates } from '@/features/finances/currency'
import {
  changedSinceSaved,
  draftFromPlan,
  effectiveItems,
  EMPTY_DRAFT,
  isAmount,
  readCostDraft,
  writeCostDraft,
} from '@/features/finances/draft'
import { clearCostDraft } from '@/features/finances/draft-key'
import { candidate } from '../fixtures/matching'

const rates: Rates = {
  perEuro: { USD: 1.25, GHS: 12.5 },
  date: '2026-12-01',
  info: {
    USD: { date: '2026-12-03', source: 'ECB' },
    GHS: { date: '2026-12-01', source: 'Bank of Ghana' },
  },
}
const item = (amount: number, o: Partial<CostItem> = {}): CostItem => ({
  amount,
  currency: 'EUR',
  period: 'year',
  origin: 'own',
  ...o,
})
const verification = { status: 'verified' as const, lastVerifiedAt: '2026-11-01T00:00:00Z' }

const programme = (changes: Partial<ProgrammeFacts> = {}): ProgrammeFacts => ({
  ...candidate(),
  studyMode: 'full_time',
  officialUrl: null,
  degreeLevel: { id: 'm', code: 'master', name: 'Master’s' },
  applicationFees: [{ amount: 75, currency: 'EUR', appliesTo: null }],
  tuition: [
    {
      category: 'international',
      amount: 4000,
      annual: 8000,
      currency: 'EUR',
      period: 'per_semester',
      year: '2027/28',
      verification,
    },
  ],
  living: candidate().living.map((l) => ({ ...l, notes: null, verifiedAt: null, source: null })),
  ...changes,
})

describe('exchange rates', () => {
  it('names the rate, its date and every source behind it', () => {
    expect(rateBetween('EUR', 'USD', rates)).toEqual({
      from: 'EUR',
      to: 'USD',
      rate: 1.25,
      date: '2026-12-03',
      sources: ['ECB'],
    })
    // Two rates combined are only as fresh as the older one.
    expect(rateBetween('USD', 'GHS', rates)).toMatchObject({
      rate: 10,
      date: '2026-12-01',
      sources: ['ECB', 'Bank of Ghana'],
    })
    expect(rateBetween('EUR', 'EUR', rates)).toBeNull()
    expect(rateBetween('EUR', 'XXX', rates)).toBeNull()
  })

  it('stays readable for large and tiny rates, and knows when it is old', () => {
    expect([1.0827, 0.000668, 1497.5576].map(formatRate)).toEqual([
      '1.0827',
      '0.000668',
      '1,497.56',
    ])
    expect(isStale('2026-12-01', new Date('2026-12-10'))).toBe(false)
    expect(isStale('2026-12-01', new Date('2026-12-20'))).toBe(true)
    expect(isStale(null)).toBe(false)
  })
})

describe('spreading a cost over time', () => {
  it.each([
    ['month', 100, 24, 1200, 2400],
    ['month', 100, 9, 900, 900],
    ['semester', 1000, 24, 2000, 4000],
    ['semester', 1000, 18, 2000, 3000],
    ['semester', 1000, 6, 1000, 1000],
    ['year', 1000, 24, 1000, 2000],
    ['year', 1000, 18, 1000, 1500],
    ['year', 1000, 9, 1000, 1000],
    ['programme', 6000, 36, 2000, 6000],
    ['programme', 6000, 10, 6000, 6000],
    ['once', 300, 24, 0, 300],
  ] as const)('%s fee of %d over %d months', (period, amount, months, yearly, total) => {
    expect(spread({ amount, period }, months)).toEqual({ yearly, total })
  })
})

describe('adding it up', () => {
  it('never counts a whole-programme fee twice', () => {
    const s = summarise({ tuition: item(9000, { period: 'programme' }) }, 36, 'EUR', rates)
    expect(s).toMatchObject({ tuition: 3000, yearly: 3000, total: 9000, monthly: 250 })
  })

  it('separates tuition, living, other and one-off costs, in one currency', () => {
    const s = summarise(
      {
        tuition: item(8000),
        food: item(200, { period: 'month' }),
        university_fees: item(150, { period: 'semester' }),
        visa: item(1250, { currency: 'GHS', period: 'once' }),
      },
      24,
      'USD',
      rates,
    )
    expect(s).toMatchObject({
      tuition: 10000,
      living: 3000,
      other: 375,
      yearly: 13375,
      once: 125,
      total: 26875,
      unconverted: [],
    })
    expect(s.yearly).toBe(s.tuition + s.living + s.other)
    expect(s.total).toBeCloseTo(s.yearly * 2 + s.once)
    expect(s.ratesUsed.map((r) => r.from)).toEqual(['EUR', 'GHS'])
  })

  it('leaves out what it cannot convert, and says so', () => {
    const s = summarise(
      { tuition: item(8000), food: item(5, { currency: 'XXX', period: 'month' }) },
      12,
      'EUR',
      rates,
    )
    expect(s.total).toBe(8000)
    expect(s.unconverted).toEqual(['food'])
  })
})

describe('figures from records', () => {
  it('keeps the published period and the middle of each living cost range', () => {
    expect(programmeItems(programme(), 'international')).toEqual({
      tuition: { amount: 4000, currency: 'EUR', period: 'semester', origin: 'record' },
      application: { amount: 75, currency: 'EUR', period: 'once', origin: 'record' },
      accommodation: { amount: 500, currency: 'EUR', period: 'month', origin: 'estimate' },
      food: { amount: 250, currency: 'EUR', period: 'month', origin: 'estimate' },
    })
  })

  it('counts “other” living costs with personal expenses', () => {
    const l = {
      currency: 'EUR',
      year: 2026,
      city: false,
      notes: null,
      verifiedAt: null,
      source: null,
    }
    expect(
      livingItems([
        { ...l, category: 'personal', min: 50, max: 150 },
        { ...l, category: 'other', min: 20, max: 40 },
      ]),
    ).toEqual({ personal: expect.objectContaining({ amount: 130 }) })
  })

  it('makes no yearly figure out of a per-credit fee', () => {
    const tuition = [{ ...programme().tuition[0]!, period: 'per_credit' as const, annual: null }]
    expect(programmeItems(programme({ tuition }), 'international').tuition).toBeUndefined()
  })

  it('compares totals only when tuition, living costs and length are known', () => {
    // €8,000 tuition, €750 a month to live on and €75 once.
    expect(recordedCost(programme(), 'GH', 'EUR', rates)).toMatchObject({
      yearly: 17000,
      total: 34075,
    })
    expect(recordedCost(programme({ tuition: [] }), 'GH', 'EUR', rates)).toBeNull()
    expect(recordedCost(programme({ durationMonths: null }), 'GH', 'EUR', rates)).toBeNull()
    expect(
      recordedCost(programme({ living: programme().living.slice(0, 1) }), 'GH', 'EUR', rates),
    ).toBeNull()
    expect(recordedCost(programme(), 'GH', 'XXX', rates)).toBeNull()
  })
})

describe('a calculation being edited', () => {
  const records = programmeItems(programme(), 'international')
  const own = (amount: string) => ({ amount, currency: 'EUR', period: 'year' as const })

  it('uses typed figures first, and leaves out what was cleared', () => {
    const d = { ...EMPTY_DRAFT, own: { tuition: own('7,500'), food: own('') } }
    const items = effectiveItems(d, records)
    expect(items.tuition).toEqual(item(7500))
    expect(items.food).toBeUndefined()
    expect(items.accommodation?.origin).toBe('estimate')
    expect(effectiveItems({ ...d, own: { tuition: own('lots') } }, records).tuition).toBeUndefined()
  })

  it('understands amounts and refuses nonsense', () => {
    expect(['0', '1,250', '1.250,50', ' 99 '].every(isAmount)).toBe(true)
    expect(['-1', 'abc', '1e400', '99999999999'].some(isAmount)).toBe(false)
  })

  it('reopens a plan with current records, and points out what changed', () => {
    const plan = {
      id: 'p',
      name: 'Munich',
      country: null,
      university: null,
      programme: { slug: 'msc', name: 'MSc' },
      feeCategory: 'international' as const,
      months: 24,
      currency: 'USD',
      updatedAt: '',
      items: {
        tuition: item(3900, { period: 'semester', origin: 'record' }),
        food: item(180, { period: 'month' }),
      },
    }
    const d = draftFromPlan(plan)
    expect(d).toMatchObject({ planId: 'p', months: '24', currency: 'USD' })
    expect(effectiveItems(d, records)).toMatchObject({
      tuition: { amount: 4000 },
      food: { amount: 180, origin: 'own' },
    })
    expect(changedSinceSaved(d, records)).toEqual([
      expect.objectContaining({ category: 'tuition' }),
    ])
    // When the record is gone, the saved figure stands in.
    expect(effectiveItems(d, {}).tuition?.amount).toBe(3900)
  })

  it('is kept for this address and this person only', () => {
    const d = { ...EMPTY_DRAFT, own: { tuition: own('100') } }
    writeCostDraft(d, '?country=ghana', null)
    expect(readCostDraft('?country=ghana', 'ada')).toEqual(d)
    expect(readCostDraft('', 'ada')).toBeNull()
    writeCostDraft(d, '', 'ada')
    expect(readCostDraft('', 'ben')).toBeNull()
    expect(readCostDraft('', null)).toBeNull()
    sessionStorage.setItem('uniquest.cost-draft', '{"from":"","owner":null,"draft":{"own":[]}}')
    expect(readCostDraft('', null)).toBeNull()
    clearCostDraft()
  })
})

describe('comparison', () => {
  beforeEach(() => selection.clear())

  it('marks the lowest only when every value is known', () => {
    expect(lowest([3, 1, 2])).toEqual([false, true, false])
    expect(lowest([3, null, 2])).toEqual([false, false, false])
    expect(lowest([2, 2])).toEqual([false, false])
    expect(lowest([2])).toEqual([false])
  })

  it('needs a room and food before it speaks of living costs', () => {
    const { living } = programme()
    expect(monthlyLiving(living, 'USD', rates)).toEqual({ min: 750, max: 1125 })
    expect(monthlyLiving(living.slice(0, 1), 'USD', rates)).toBeNull()
    expect(monthlyLiving(living, 'XXX', rates)).toBeNull()
  })

  it('holds up to four picks of each kind and remembers them', () => {
    for (const n of [1, 2, 3, 4, 5])
      selection.toggle('programmes', { slug: `p-${n}`, name: `P ${n}` })
    selection.toggle('universities', { slug: 'u', name: 'U' })
    selection.toggle('programmes', { slug: 'p-2', name: 'P 2' })
    expect(selection.get().programmes.map((p) => p.slug)).toEqual(['p-1', 'p-3', 'p-4'])
    expect(selection.get()).toMatchObject({ universities: [{ slug: 'u' }], latest: 'programmes' })
    expect(JSON.parse(localStorage.getItem('uniquest.compare')!)).toEqual(selection.get())
  })

  it('reads shared links safely', () => {
    expect(readSlugs(['a,b', 'a', '<x>', 'C', 'c', 'd', 'e'])).toEqual(['a', 'b', 'c', 'd'])
  })
})
