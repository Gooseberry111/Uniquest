import { z } from '@/lib/zod'
import { parseMoney } from '@/features/student/schemas'
import type { DegreeLevelCode, StudentCategory } from '@/types/catalog'
import type { FinancialPlan } from '@/services/finances'
import {
  COST_CATEGORIES,
  COSTS,
  type CostCategory,
  type CostItem,
  type CostItems,
  type CostPeriod,
} from './costs'
import { COST_DRAFT_KEY } from './draft-key'

/**
 * A cost calculation being edited. Only what the person chose or typed is kept.
 * Figures from records are looked up again every time, so they are never out of
 * date, and typing over one is all it takes to replace it.
 */

/** A figure as typed. An empty amount means "leave this out". */
export interface OwnFigure {
  amount: string
  currency: string
  period: CostPeriod
}

export interface CostDraft {
  /** The saved plan being edited. */
  planId: string | null
  name: string
  country: string
  university: string
  programme: string
  /** Narrows the programme list. */
  level: DegreeLevelCode | ''
  /** Null means the category that follows from the student's nationality. */
  feeCategory: StudentCategory | null
  /** Empty means the programme's own length, or one year. */
  months: string
  /** Currency to show amounts in. Empty means the usual one for this person. */
  currency: string
  own: Partial<Record<CostCategory, OwnFigure>>
  /** Figures from records when the plan was saved, in case they are gone now. */
  saved: CostItems
}

export const EMPTY_DRAFT: CostDraft = {
  planId: null,
  name: '',
  country: '',
  university: '',
  programme: '',
  level: '',
  feeCategory: null,
  months: '',
  currency: '',
  own: {},
  saved: {},
}

const MAX_AMOUNT = 1e10

export const isAmount = (text: string) => {
  const n = parseMoney(text.trim())
  return Number.isFinite(n) && n >= 0 && n < MAX_AMOUNT
}
export const isMonths = (text: string) =>
  /^\d{1,3}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 120

/** What counts for each cost: the typed figure, then the record, then the saved plan. */
export function effectiveItems(draft: CostDraft, records: CostItems): CostItems {
  const items: CostItems = {}
  for (const c of COST_CATEGORIES) {
    const own = draft.own[c]
    if (!own) {
      const item = records[c] ?? draft.saved[c]
      if (item) items[c] = item
    } else if (own.amount.trim() && isAmount(own.amount)) {
      const { currency, period } = own
      items[c] = { amount: parseMoney(own.amount.trim()), currency, period, origin: 'own' }
    }
  }
  // Separate costs typed in replace one figure for everything.
  const parts = COST_CATEGORIES.filter((c) => c !== 'living' && COSTS[c].group === 'living')
  if (!draft.own.living && parts.some((c) => items[c]?.origin === 'own')) delete items.living
  return items
}

/** A saved figure whose record now says something else. */
export function changedSinceSaved(
  draft: CostDraft,
  records: CostItems,
): { category: CostCategory; before: CostItem; now: CostItem }[] {
  return COST_CATEGORIES.flatMap((category) => {
    const before = draft.saved[category]
    const now = records[category]
    return before &&
      now &&
      !draft.own[category] &&
      (before.amount !== now.amount ||
        before.currency !== now.currency ||
        before.period !== now.period)
      ? [{ category, before, now }]
      : []
  })
}

export function draftFromPlan(p: FinancialPlan): CostDraft {
  const own: CostDraft['own'] = {}
  const saved: CostItems = {}
  for (const c of COST_CATEGORIES) {
    const i = p.items[c]
    if (!i) continue
    if (i.origin === 'own')
      own[c] = { amount: String(i.amount), currency: i.currency, period: i.period }
    else saved[c] = i
  }
  return {
    ...EMPTY_DRAFT,
    planId: p.id,
    name: p.name,
    country: p.country?.slug ?? '',
    university: p.university?.slug ?? '',
    programme: p.programme?.slug ?? '',
    feeCategory: p.feeCategory,
    months: String(p.months),
    currency: p.currency,
    own,
    saved,
  }
}

// Keeping the draft in this tab ------------------------------------------------------------------

const slug = z.string().regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/)
const category = z.enum(Object.keys(COSTS) as [CostCategory, ...CostCategory[]])
const period = z.enum(['month', 'semester', 'year', 'programme', 'once'])
const currency = z.string().regex(/^[A-Z]{3}$/)
const schema = z.object({
  /** The address the draft belongs to, e.g. "?programme=msc-data-science". */
  from: z.string(),
  owner: z.string().nullable(),
  draft: z.object({
    planId: z.string().nullable(),
    name: z.string(),
    country: slug,
    university: slug,
    programme: slug,
    level: z.enum(['', 'bachelor', 'master', 'phd']),
    feeCategory: z.enum(['domestic', 'eu_eea', 'international']).nullable(),
    months: z.string(),
    currency: z.union([z.literal(''), currency]),
    own: z.partialRecord(category, z.object({ amount: z.string(), currency, period })),
    saved: z.partialRecord(
      category,
      z.object({
        amount: z.number(),
        currency,
        period,
        origin: z.enum(['record', 'estimate', 'own']),
      }),
    ),
  }),
})

/** The draft in this tab, if it was made on this address by this person (or a guest). */
export function readCostDraft(from: string, userId: string | null): CostDraft | null {
  try {
    const v = schema.safeParse(JSON.parse(sessionStorage.getItem(COST_DRAFT_KEY) ?? 'null'))
    if (!v.success || v.data.from !== from) return null
    return v.data.owner === null || v.data.owner === userId ? v.data.draft : null
  } catch {
    return null
  }
}

export function writeCostDraft(draft: CostDraft, from: string, userId: string | null): void {
  try {
    sessionStorage.setItem(COST_DRAFT_KEY, JSON.stringify({ from, owner: userId, draft }))
  } catch {
    // The calculator still works on this page.
  }
}
