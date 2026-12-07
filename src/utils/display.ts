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

/** What a scholarship pays for, when there is no single amount. */
export function fundingInWords(
  s: Pick<ScholarshipSummary, 'fundingType' | 'coversTuition'>,
): string | null {
  if (s.fundingType === 'full')
    return s.coversTuition === false ? 'Living costs' : 'Tuition and living costs'
  return s.coversTuition ? 'The full tuition fee' : null
}

/** "€10,000 per year", or null when no amount is published. */
export function fundingLabel(
  s: Pick<ScholarshipSummary, 'amount' | 'currency' | 'amountPeriod'>,
): string | null {
  if (s.amount === null || !s.currency) return null
  return `${formatMoney(s.amount, s.currency)}${s.amountPeriod ? ` ${s.amountPeriod}` : ''}`
}
