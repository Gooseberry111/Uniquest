import type { SavedKind } from './types'

/** What a guest wanted to save before logging in. Kept in this tab for a short while. */
const KEY = 'uniquest.pending-save'
const MAX_AGE = 15 * 60_000

export const pendingSave = {
  remember(kind: SavedKind, id: string) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ kind, id, at: Date.now() }))
    } catch {
      // They can still click again after logging in.
    }
  },
  /** True once, if this is the item that was clicked. */
  take(kind: SavedKind, id: string): boolean {
    try {
      const raw = sessionStorage.getItem(KEY)
      if (!raw) return false
      const p = JSON.parse(raw) as { kind?: string; id?: string; at?: number }
      const fresh = Date.now() - Number(p.at) < MAX_AGE
      const mine = p.kind === kind && p.id === id
      if (mine || !fresh) sessionStorage.removeItem(KEY)
      return mine && fresh
    } catch {
      return false
    }
  },
}
