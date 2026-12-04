export const COST_DRAFT_KEY = 'uniquest.cost-draft'

/** Forget the unsaved calculation in this tab, for example when someone logs out. */
export function clearCostDraft(): void {
  try {
    sessionStorage.removeItem(COST_DRAFT_KEY)
  } catch {
    // Nothing was stored.
  }
}
