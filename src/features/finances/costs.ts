import { feeCategory, pickFee } from '@/features/matching/finance'
import type { ProgrammeFacts, LivingFact } from '@/features/facts/types'
import type { BillingPeriod, StudentCategory } from '@/types/catalog'
import { convert, rateBetween, type Rates, type RateUsed } from './currency'

/**
 * What studying somewhere costs. Pure functions over amounts that keep their own
 * currency and period; nothing is rounded until it is shown.
 */

export type CostCategory =
  | 'tuition'
  | 'university_fees'
  | 'accommodation'
  | 'food'
  | 'transport'
  | 'health_insurance'
  | 'personal'
  | 'other_yearly'
  | 'application'
  | 'visa'
  | 'other_once'
export type CostPeriod = 'month' | 'semester' | 'year' | 'programme' | 'once'
/** A published record, an estimate, or the student's own figure. */
export type CostOrigin = 'record' | 'estimate' | 'own'
export type CostGroup = 'tuition' | 'living' | 'other' | 'once'

interface CategoryInfo {
  label: string
  group: CostGroup
  /** The first one is the default. The database accepts the same list. */
  periods: readonly CostPeriod[]
  hint?: string
}

export const COSTS: Record<CostCategory, CategoryInfo> = {
  tuition: { label: 'Tuition', group: 'tuition', periods: ['year', 'semester', 'programme'] },
  accommodation: { label: 'Accommodation', group: 'living', periods: ['month', 'year'] },
  food: { label: 'Food', group: 'living', periods: ['month', 'year'] },
  transport: { label: 'Transport', group: 'living', periods: ['month', 'year'] },
  health_insurance: { label: 'Health insurance', group: 'living', periods: ['month', 'year'] },
  personal: {
    label: 'Personal expenses',
    group: 'living',
    periods: ['month', 'year'],
    hint: 'Phone, clothes, going out',
  },
  university_fees: {
    label: 'University fees',
    group: 'other',
    periods: ['year', 'semester'],
    hint: 'Registration, student union, materials',
  },
  other_yearly: {
    label: 'Other yearly costs',
    group: 'other',
    periods: ['year'],
    hint: 'For example a flight home',
  },
  application: { label: 'Application fees', group: 'once', periods: ['once'] },
  visa: { label: 'Visa and residence permit', group: 'once', periods: ['once'] },
  other_once: {
    label: 'Other one-off costs',
    group: 'once',
    periods: ['once'],
    hint: 'Flight there, rental deposit, laptop',
  },
}
export const COST_CATEGORIES = Object.keys(COSTS) as CostCategory[]

export const PERIOD_LABEL: Record<CostPeriod, string> = {
  month: 'a month',
  semester: 'a semester',
  year: 'a year',
  programme: 'in total',
  once: 'once',
}

export interface CostItem {
  amount: number
  currency: string
  period: CostPeriod
  origin: CostOrigin
}
export type CostItems = Partial<Record<CostCategory, CostItem>>

/**
 * One cost per study year and over the whole programme, in its own currency.
 * A fee for the whole programme is spread over its years and counted once.
 */
export function spread(item: Pick<CostItem, 'amount' | 'period'>, months: number) {
  const { amount, period } = item
  const years = Math.max(1, months / 12)
  switch (period) {
    case 'month':
      return { yearly: amount * Math.min(12, months), total: amount * months }
    case 'semester': {
      const semesters = Math.max(1, Math.ceil(months / 6))
      return { yearly: amount * Math.min(2, semesters), total: amount * semesters }
    }
    case 'year':
      return { yearly: amount, total: amount * years }
    case 'programme':
      return { yearly: amount / years, total: amount }
    case 'once':
      return { yearly: 0, total: amount }
  }
}

export interface CostLine {
  category: CostCategory
  item: CostItem
  /** In the display currency. Null when there is no exchange rate. */
  yearly: number | null
  total: number | null
}

export interface CostSummary {
  currency: string
  months: number
  lines: CostLine[]
  /** Per study year. */
  tuition: number
  living: number
  other: number
  yearly: number
  /** Paid once. */
  once: number
  /** Everything, start to finish. */
  total: number
  /** The whole amount spread over every month of study. */
  monthly: number
  /** Costs left out because no exchange rate is on record. */
  unconverted: CostCategory[]
  ratesUsed: RateUsed[]
}

export function summarise(
  items: CostItems,
  months: number,
  currency: string,
  rates: Rates,
): CostSummary {
  const lines = COST_CATEGORIES.flatMap((category): CostLine[] => {
    const item = items[category]
    if (!item) return []
    const { yearly, total } = spread(item, months)
    return [
      {
        category,
        item,
        yearly: convert(yearly, item.currency, currency, rates),
        total: convert(total, item.currency, currency, rates),
      },
    ]
  })
  const sum = (key: 'yearly' | 'total', group?: CostGroup) =>
    lines.reduce((n, l) => n + (!group || COSTS[l.category].group === group ? (l[key] ?? 0) : 0), 0)
  const total = sum('total')
  return {
    currency,
    months,
    lines,
    tuition: sum('yearly', 'tuition'),
    living: sum('yearly', 'living'),
    other: sum('yearly', 'other'),
    yearly: sum('yearly'),
    once: sum('total', 'once'),
    total,
    monthly: total / Math.max(1, months),
    unconverted: lines.filter((l) => l.total === null).map((l) => l.category),
    ratesUsed: [...new Set(lines.map((l) => l.item.currency))].flatMap(
      (from) => rateBetween(from, currency, rates) ?? [],
    ),
  }
}

// From records ---------------------------------------------------------------------------------

const FROM_BILLING: Record<BillingPeriod, CostPeriod | null> = {
  per_year: 'year',
  per_semester: 'semester',
  total_programme: 'programme',
  per_credit: null,
}

/** The published fee for one kind of student, or null when there is none to use. */
export function tuitionItem(p: ProgrammeFacts, category: StudentCategory): CostItem | null {
  const picked = pickFee(p.tuition, category)
  const period = picked && FROM_BILLING[picked.fee.period]
  return period
    ? { amount: picked.fee.amount, currency: picked.fee.currency, period, origin: 'record' }
    : null
}

/** Living costs on record as monthly estimates: the middle of each published range. */
export function livingItems(living: readonly LivingFact[]): CostItems {
  const items: CostItems = {}
  for (const l of living) {
    const category = l.category === 'other' ? 'personal' : l.category
    const amount = Math.round((l.min + l.max) / 2)
    const before = items[category]
    items[category] = {
      // "Other" living costs are counted with personal expenses.
      amount: before?.currency === l.currency ? before.amount + amount : amount,
      currency: l.currency,
      period: 'month',
      origin: 'estimate',
    }
  }
  return items
}

export function programmeItems(p: ProgrammeFacts, category: StudentCategory): CostItems {
  const tuition = tuitionItem(p, category)
  const fee = p.applicationFees.find((f) => f.appliesTo === category || f.appliesTo === null)
  return {
    ...livingItems(p.living),
    ...(tuition && { tuition }),
    ...(fee && {
      application: { amount: fee.amount, currency: fee.currency, period: 'once', origin: 'record' },
    }),
  }
}

/** Room and food are the least a useful living cost estimate must cover. */
export const coversLiving = (living: readonly LivingFact[]) =>
  ['accommodation', 'food'].every((c) => living.some((l) => l.category === c))

/**
 * Yearly and total cost of a programme from records alone, for comparing. Null
 * unless tuition, living costs and the length are all on record.
 */
export function recordedCost(
  p: ProgrammeFacts,
  nationality: string | null,
  currency: string,
  rates: Rates,
): CostSummary | null {
  const items = programmeItems(p, feeCategory(nationality, p.country.iso2))
  if (!items.tuition || !p.durationMonths || !coversLiving(p.living)) return null
  const summary = summarise(items, p.durationMonths, currency, rates)
  return summary.unconverted.length ? null : summary
}
