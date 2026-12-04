import { useSyncExternalStore } from 'react'

/**
 * What someone has picked to compare. Kept in the browser so it survives moving
 * between pages and works without an account. Only public names and slugs.
 */

export type ComparisonKind = 'programmes' | 'universities'
export interface Pick {
  slug: string
  name: string
}
export interface Selection {
  programmes: readonly Pick[]
  universities: readonly Pick[]
  /** The kind changed last, shown in the bar. */
  latest: ComparisonKind
}

export const MAX_COMPARED = 4
const KEY = 'uniquest.compare'
const EMPTY: Selection = { programmes: [], universities: [], latest: 'programmes' }
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

const picks = (v: unknown): Pick[] =>
  (Array.isArray(v) ? (v as Partial<Pick>[]) : [])
    .filter((p) => typeof p?.slug === 'string' && SLUG.test(p.slug) && typeof p.name === 'string')
    .map((p) => ({ slug: p.slug!, name: p.name!.slice(0, 200) }))
    .slice(0, MAX_COMPARED)

function read(): Selection {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Selection> | null
    if (!v || typeof v !== 'object') return EMPTY
    return {
      programmes: picks(v.programmes),
      universities: picks(v.universities),
      latest: v.latest === 'universities' ? 'universities' : 'programmes',
    }
  } catch {
    return EMPTY
  }
}

let current: Selection | null = null
const listeners = new Set<() => void>()
const get = () => (current ??= read())

function set(next: Selection) {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private browsing: the selection still works until the page closes.
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    current = null
    listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export const selection = {
  get,
  set: (kind: ComparisonKind, items: readonly Pick[]) =>
    set({ ...get(), [kind]: items.slice(0, MAX_COMPARED), latest: kind }),
  toggle(kind: ComparisonKind, item: Pick) {
    const items = get()[kind]
    selection.set(
      kind,
      items.some((i) => i.slug === item.slug)
        ? items.filter((i) => i.slug !== item.slug)
        : [...items, item],
    )
  },
  clear: () => set(EMPTY),
}

export const useSelection = () => useSyncExternalStore(subscribe, get, () => EMPTY)

/** Read slugs from a shared link: valid, unique and at most four. */
export function readSlugs(values: readonly string[]): string[] {
  return [...new Set(values.flatMap((v) => v.split(',')).filter((v) => SLUG.test(v)))].slice(
    0,
    MAX_COMPARED,
  )
}
