import type { ScholarshipSummary } from '@/types/catalog'
import { formatMoney } from './format'

/** "Technical University of Munich" → "TUM" style monogram (capitalised words only). */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
}

/** "€10,000 per year", or null when no amount is published. */
export function fundingLabel(
  s: Pick<ScholarshipSummary, 'amount' | 'currency' | 'amountPeriod'>,
): string | null {
  if (s.amount === null || !s.currency) return null
  return `${formatMoney(s.amount, s.currency)}${s.amountPeriod ? ` ${s.amountPeriod}` : ''}`
}
