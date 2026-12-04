import { BILLING_PERIOD_LABEL, MONTHS, VERIFICATION_MAX_AGE_DAYS } from '@/constants/catalog'
import type { BillingPeriod, VerificationStatus } from '@/types/catalog'

const LOCALE = 'en-GB'

/** "€6,000", "£28,667". Whole units unless the amount has meaningful decimals. */
export function formatMoney(amount: number, currency: string): string {
  const fractional = Math.round(amount * 100) % 100 !== 0 && amount < 1000
  try {
    return new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency,
      maximumFractionDigits: fractional ? 2 : 0,
      minimumFractionDigits: fractional ? 2 : 0,
    }).format(amount)
  } catch {
    return `${amount.toLocaleString(LOCALE)} ${currency}`
  }
}

/** The amount exactly as given, with decimals only when there are any. */
export function formatExactMoney(amount: number, currency: string): string {
  const digits = Number.isInteger(amount) ? 0 : 2
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount)
}

export function formatFee(amount: number, currency: string, period: BillingPeriod): string {
  if (amount === 0) return 'No tuition fee'
  return `${formatMoney(amount, currency)} ${BILLING_PERIOD_LABEL[period]}`
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value)
}

/** 12 → "1 year", 18 → "18 months", 24 → "2 years". */
export function formatDuration(months: number | null | undefined): string | null {
  if (!months || months <= 0) return null
  if (months % 12 === 0) {
    const years = months / 12
    return `${years} ${years === 1 ? 'year' : 'years'}`
  }
  return `${months} months`
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? `Month ${month}`
}

export function formatMonthList(months: readonly number[]): string | null {
  if (!months.length) return null
  return months.map(monthName).join(', ')
}

/** Parse "YYYY-MM-DD" as a calendar date (no timezone shift). */
function parseDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(value.length > 10 ? new Date(value) : parseDate(value))
}

export function formatMonthYear(value: string | null | undefined): string | null {
  if (!value) return null
  return new Intl.DateTimeFormat(LOCALE, { month: 'short', year: 'numeric' }).format(
    new Date(value),
  )
}

export type DeadlineState =
  | { kind: 'none' }
  | { kind: 'closed'; label: string }
  | { kind: 'soon'; label: string; days: number }
  | { kind: 'open'; label: string; days: number }

/** Describe a deadline relative to today. "Soon" means within 30 days. */
export function describeDeadline(date: string | null, today: Date = new Date()): DeadlineState {
  if (!date) return { kind: 'none' }
  const deadline = parseDate(date)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((deadline.getTime() - start.getTime()) / 86_400_000)
  const formatted = formatDate(date) ?? date
  if (days < 0) return { kind: 'closed', label: `Closed ${formatted}` }
  if (days === 0) return { kind: 'soon', label: 'Closes today', days }
  if (days <= 30)
    return { kind: 'soon', label: `Closes in ${days} ${days === 1 ? 'day' : 'days'}`, days }
  return { kind: 'open', label: `Deadline ${formatted}`, days }
}

export type Freshness =
  | { kind: 'verified'; label: string }
  | { kind: 'due'; label: string }
  | { kind: 'unknown'; label: string }

/**
 * Turn a record's verification state into what users see. Outdated records
 * are never shown as current: anything older than the maximum age, or
 * flagged for an update, reads "Verification due".
 */
export function describeFreshness(
  status: VerificationStatus,
  lastVerifiedAt: string | null,
  today: Date = new Date(),
): Freshness {
  if (status === 'needs_updating') return { kind: 'due', label: 'Verification due' }
  if (status !== 'verified') return { kind: 'unknown', label: 'Not verified' }
  if (!lastVerifiedAt) return { kind: 'unknown', label: 'Verification date unavailable' }
  const ageDays = (today.getTime() - new Date(lastVerifiedAt).getTime()) / 86_400_000
  if (ageDays > VERIFICATION_MAX_AGE_DAYS) return { kind: 'due', label: 'Verification due' }
  return { kind: 'verified', label: `Verified ${formatMonthYear(lastVerifiedAt)}` }
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}
