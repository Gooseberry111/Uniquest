import type { LivingFact } from '@/features/facts/types'
import { convert, type Rates } from '@/features/finances/currency'
import { coversLiving } from '@/features/finances/costs'

/** Numbers behind the comparison tables. */

/** Mark the lowest value. Only when every value is known and they differ. */
export function lowest(values: readonly (number | null)[]): boolean[] {
  const known = values.filter((v) => v !== null)
  const min = Math.min(...known)
  return values.map(
    (v) =>
      known.length === values.length && known.length > 1 && v === min && Math.max(...known) > min,
  )
}

/** Monthly living costs in one currency, when at least a room and food are on record. */
export function monthlyLiving(
  living: readonly LivingFact[],
  currency: string,
  rates: Rates,
): { min: number; max: number } | null {
  if (!coversLiving(living)) return null
  let min = 0
  let max = 0
  for (const l of living) {
    const lo = convert(l.min, l.currency, currency, rates)
    const hi = convert(l.max, l.currency, currency, rates)
    if (lo === null || hi === null) return null
    min += lo
    max += hi
  }
  return { min, max }
}
