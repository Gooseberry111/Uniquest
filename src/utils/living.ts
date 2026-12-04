import type { LivingCostCategory } from '@/types/catalog'

/** Rent and food, or one total, is the least a useful living cost estimate must cover. */
export function coversLiving(costs: readonly { category: LivingCostCategory }[]): boolean {
  const has = (c: LivingCostCategory) => costs.some((x) => x.category === c)
  return has('total') || (has('accommodation') && has('food'))
}

/**
 * The figures that describe a place, without counting anything twice. A city with its
 * own complete figures stands alone; otherwise the country's fill the gaps. A total is
 * used only where rent and food aren't given separately. The database applies the same
 * rule in living_costs_for().
 */
export function costsFor<T extends { category: LivingCostCategory; cityName: string | null }>(
  costs: readonly T[],
  city: string | null,
): T[] {
  const own = costs.filter((c) => city !== null && c.cityName === city)
  const national = costs.filter((c) => c.cityName === null)
  const picked = coversLiving(own)
    ? own
    : [...own, ...national.filter((n) => !own.some((o) => o.category === n.category))]
  const parts = picked.filter((c) => c.category !== 'total')
  return coversLiving(parts) || parts.length === picked.length
    ? parts
    : picked.filter((c) => c.category === 'total')
}
