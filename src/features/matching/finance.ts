import type { StudentBudget } from '@/features/student/types'
import type { StudentCategory } from '@/types/catalog'
import { formatMoney } from '@/utils/format'
import type { Candidate, CandidateFee, FinancialFit, Rates } from './types'

/** Members of the EU and the European Economic Area. */
const EU_EEA = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE'.split(
    ' ',
  ),
)

/** Which published fee applies. Universities may also look at where someone lives. */
export function feeCategory(nationality: string | null, countryIso2: string): StudentCategory {
  if (!nationality) return 'international'
  if (nationality === countryIso2) return 'domestic'
  return EU_EEA.has(nationality) && EU_EEA.has(countryIso2) ? 'eu_eea' : 'international'
}

/** Convert through the euro. Null when a rate is not on record. */
export function convert(amount: number, from: string, to: string, rates: Rates): number | null {
  if (from === to) return amount
  const a = from === 'EUR' ? 1 : rates.perEuro[from]
  const b = to === 'EUR' ? 1 : rates.perEuro[to]
  return a && b ? (amount / a) * b : null
}

/** 1 within the limit, falling to 0 at 25% over it. */
export function affordability(cost: number, limit: number): number {
  if (cost <= limit) return 1
  return limit <= 0 ? 0 : Math.max(0, 1 - (cost - limit) / (limit * 0.25))
}

const FEE_FOR: Record<StudentCategory, string> = {
  international: 'international students',
  eu_eea: 'EU and EEA students',
  domestic: 'domestic students',
}

function pickFee(fees: readonly CandidateFee[], category: StudentCategory) {
  const own = fees.find((f) => f.category === category)
  if (own) return { fee: own, fallback: false }
  const other = fees.find((f) => f.category === 'international')
  return other ? { fee: other, fallback: true } : null
}

export function checkFinances(c: Candidate, budget: StudentBudget, rates: Rates): FinancialFit {
  const { currency, maxTuitionPerYear: maxTuition, maxTotalPerYear: maxTotal } = budget
  const hasBudget = currency !== null && (maxTuition !== null || maxTotal !== null)
  const needsFunding = budget.scholarshipNeed === 'required'
  const concerns: string[] = []
  const missing: string[] = []

  // Tuition
  const category = feeCategory(budget.nationality, c.country.iso2)
  const picked = pickFee(c.tuition, category)
  let tuition: FinancialFit['tuition'] = null
  if (!picked) missing.push(`Tuition for ${FEE_FOR[category]} isn’t on record.`)
  else if (picked.fee.annual === null)
    missing.push(
      'Tuition is charged per credit, so we can’t work out a yearly cost. Check the programme page.',
    )
  else {
    const { annual, currency: own } = picked.fee
    const inMine = currency ? convert(annual, own, currency, rates) : null
    tuition =
      inMine === null || !currency
        ? { amount: annual, currency: own, converted: false }
        : { amount: inMine, currency, converted: own !== currency }
    if (picked.fallback)
      missing.push('We only have the fee for international students on record. Yours may be lower.')
    if (!budget.nationality)
      missing.push(
        'We used the fee for international students. Add your nationality to check which fee applies.',
      )
    if (currency && inMine === null)
      missing.push(`We have no exchange rate from ${own} to ${currency}, so we can’t compare.`)
  }

  // Living costs: only a figure that at least covers a room and food is useful.
  let living: FinancialFit['living'] = null
  const has = (k: string) => c.living.some((l) => l.category === k)
  if (has('accommodation') && has('food')) {
    const to = currency ?? c.living[0]!.currency
    const sum = (key: 'min' | 'max') =>
      c.living.reduce<number | null>((total, l) => {
        const v = convert(l[key] * 12, l.currency, to, rates)
        return total === null || v === null ? null : total + v
      }, 0)
    const [min, max] = [sum('min'), sum('max')]
    if (min !== null && max !== null) living = { min, max, currency: to }
  }

  const comparable = hasBudget && tuition !== null && tuition.currency === currency
  const cost = comparable ? tuition!.amount : null
  const total = cost !== null && living ? cost + (living.min + living.max) / 2 : null

  const limits: { cost: number; limit: number }[] = []
  if (cost !== null && maxTuition !== null) limits.push({ cost, limit: maxTuition })
  if (maxTotal !== null && total !== null) limits.push({ cost: total, limit: maxTotal })
  // Without living costs we only know that tuition alone is already too much.
  else if (maxTotal !== null && cost !== null && cost > maxTotal)
    limits.push({ cost, limit: maxTotal })
  if (maxTotal !== null && living === null)
    missing.push(`Living costs in ${c.country.name} aren’t on record yet.`)

  let points = limits.length ? Math.min(...limits.map((l) => affordability(l.cost, l.limit))) : null

  const totalUnknown = maxTotal !== null && total === null && maxTuition === null
  const withinBudget = limits.length > 0 && points === 1 && !totalUnknown
  const comfortable = withinBudget && limits.every((l) => l.cost <= l.limit * 0.8)

  // Scholarships
  const full = c.scholarships.find((s) => s.funding === 'full' || s.coversTuition)
  if (needsFunding) {
    if (!c.scholarships.length) {
      concerns.push('You need a scholarship, and we have none on record that fits.')
      points = points === null ? 0 : Math.min(points, 0.5)
    } else if (points === null && !hasBudget) points = full ? 1 : 0.7
  }

  const money = (n: number, cur = currency!) => formatMoney(Math.round(n), cur)
  let text: string
  if (tuition === null) text = missing[0]!
  else {
    const amount =
      tuition.amount === 0
        ? 'No tuition fee'
        : `Tuition is ${tuition.converted ? 'about ' : ''}${money(tuition.amount, tuition.currency)} a year`
    if (!hasBudget || cost === null) text = `${amount}.`
    else if (total !== null && maxTotal !== null) {
      text = `${amount}. With living costs, about ${money(total)} a year against your ${money(maxTotal)}.`
      if (maxTuition !== null && cost > maxTuition)
        text += ` Tuition alone is over your ${money(maxTuition)} limit.`
    } else if (maxTuition !== null)
      text = `${amount}, ${cost <= maxTuition ? 'within' : 'over'} your ${money(maxTuition)} limit.`
    else
      text =
        cost > maxTotal!
          ? `${amount}, more than your whole ${money(maxTotal!)} budget.`
          : `${amount}, which leaves ${money(maxTotal! - cost)} of your budget for living costs.`
  }
  if (points !== null && points < 1 && limits.some((l) => l.cost > l.limit))
    concerns.push(
      full
        ? 'It costs more than your budget. A scholarship on record could cover tuition, if you win it.'
        : 'It costs more than your budget.',
    )

  return {
    currency,
    tuition,
    living,
    points,
    asked: hasBudget || needsFunding,
    withinBudget,
    comfortable,
    text,
    concerns,
    missing,
  }
}
