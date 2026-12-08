import { useSyncExternalStore } from 'react'

/**
 * Whether a CSS media query matches now, updated when it changes. Use it to
 * render only one of two layouts when hiding the other with CSS would still
 * download its images.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
