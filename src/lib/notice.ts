import { useSyncExternalStore } from 'react'

/** A short message at the top of the screen, for actions without a place of their own. */
export interface Notice {
  text: string
  tone?: 'success' | 'error'
  link?: { to: string; label: string }
}

let current: Notice | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: Notice | null) {
  current = next
  clearTimeout(timer)
  // Errors stay longer, because they need reading.
  if (next) timer = setTimeout(() => set(null), next.tone === 'error' ? 9000 : 4500)
  listeners.forEach((l) => l())
}

export const notify = (notice: Notice) => set(notice)
export const closeNotice = () => set(null)

export function useNotice(): Notice | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => null,
  )
}
