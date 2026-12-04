import type { ComparisonKind } from '@/features/comparison/selection'
import {
  COST_CATEGORIES,
  type CostCategory,
  type CostItem,
  type CostItems,
} from '@/features/finances/costs'
import type { StudentCategory } from '@/types/catalog'
import { num, run, save, type Row } from './facts'

/** The student's own plans and comparisons. Row Level Security returns only theirs. */

export interface PlanPlace {
  slug: string
  name: string
}

export interface FinancialPlan {
  id: string
  name: string
  country: PlanPlace | null
  university: PlanPlace | null
  programme: PlanPlace | null
  feeCategory: StudentCategory
  months: number
  currency: string
  items: CostItems
  updatedAt: string
}

const FIELDS =
  'id,name,fee_category,duration_months,display_currency,updated_at,country:countries(slug,name),university:universities(slug,name),programme:programmes(slug,title),financial_plan_items(category,amount,currency_code,period,origin)'

const place = (v: unknown): PlanPlace | null => {
  const r = (Array.isArray(v) ? v[0] : v) as Row | null | undefined
  return r ? { slug: String(r.slug), name: String(r.name ?? r.title) } : null
}

function mapPlan(r: Row): FinancialPlan {
  const rows = (r.financial_plan_items as Row[] | null) ?? []
  return {
    id: String(r.id),
    name: String(r.name),
    country: place(r.country),
    university: place(r.university),
    programme: place(r.programme),
    feeCategory: r.fee_category as StudentCategory,
    months: num(r.duration_months) ?? 12,
    currency: String(r.display_currency),
    items: Object.fromEntries(
      rows.map((i) => [
        i.category,
        {
          amount: Number(i.amount),
          currency: String(i.currency_code),
          period: i.period,
          origin: i.origin,
        } as CostItem,
      ]),
    ),
    updatedAt: String(r.updated_at),
  }
}

export async function listPlans(): Promise<FinancialPlan[]> {
  const data = await run<Row[]>((db) =>
    db.from('financial_plans').select(FIELDS).order('updated_at', { ascending: false }),
  )
  return data.map(mapPlan)
}

export async function getPlan(id: string): Promise<FinancialPlan | null> {
  const [row] = await run<Row[]>((db) => db.from('financial_plans').select(FIELDS).eq('id', id))
  return row ? mapPlan(row) : null
}

export interface PlanInput {
  /** Null creates a new plan. */
  id: string | null
  name: string
  country: string | null
  university: string | null
  programme: string | null
  feeCategory: StudentCategory
  months: number
  currency: string
  items: CostItems
}

export async function savePlan(p: PlanInput): Promise<string> {
  return save<string>((db) =>
    db.rpc('save_financial_plan', {
      p_id: p.id,
      p_name: p.name,
      p_country: p.country,
      p_university: p.university,
      p_programme: p.programme,
      p_fee_category: p.feeCategory,
      p_duration_months: p.months,
      p_display_currency: p.currency,
      p_items: COST_CATEGORIES.flatMap((category: CostCategory) => {
        const i = p.items[category]
        return i
          ? [
              {
                category,
                amount: i.amount,
                currency_code: i.currency,
                period: i.period,
                origin: i.origin,
              },
            ]
          : []
      }),
    }),
  )
}

export async function deletePlan(id: string): Promise<void> {
  await run((db) => db.from('financial_plans').delete().eq('id', id))
}

// Comparisons ------------------------------------------------------------------------------

export interface SavedComparison {
  id: string
  kind: ComparisonKind
  title: string
  items: PlanPlace[]
  createdAt: string
}

export async function listComparisons(): Promise<SavedComparison[]> {
  const data = await run<Row[]>((db) =>
    db
      .from('comparisons')
      .select(
        'id,kind,title,created_at,comparison_items(position,programme:programmes(slug,title),university:universities(slug,name))',
      )
      .order('created_at', { ascending: false }),
  )
  return data.map((r) => ({
    id: String(r.id),
    kind: r.kind as ComparisonKind,
    title: String(r.title),
    // An item that is no longer published comes back empty.
    items: ((r.comparison_items as Row[] | null) ?? [])
      .sort((a, b) => Number(a.position) - Number(b.position))
      .flatMap((i) => place(i.programme) ?? place(i.university) ?? []),
    createdAt: String(r.created_at),
  }))
}

export async function saveComparison(input: {
  kind: ComparisonKind
  title: string
  slugs: readonly string[]
}): Promise<string> {
  return save<string>((db) =>
    db.rpc('save_comparison', {
      p_kind: input.kind,
      p_title: input.title.slice(0, 160),
      p_slugs: [...input.slugs],
    }),
  )
}

export async function deleteComparison(id: string): Promise<void> {
  await run((db) => db.from('comparisons').delete().eq('id', id))
}
