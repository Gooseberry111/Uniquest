export const DRAFT_KEY = 'uniquest.match-answers'

/** Forget the unsaved answers in this tab, for example when someone logs out. */
export function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Nothing was stored.
  }
}
