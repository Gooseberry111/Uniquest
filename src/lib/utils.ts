import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge needs to know about our custom theme tokens so that,
 * e.g., `text-section` (font size) and `text-ink` (colour) are not
 * treated as conflicting classes.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['hero', 'hero-sm', 'section', 'section-sm'],
      radius: ['card', 'panel'],
      shadow: ['soft', 'lift', 'glow'],
    },
  },
})

/** Compose class names, resolving Tailwind conflicts (last one wins). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
