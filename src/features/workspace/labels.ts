import { formatDate, monthName } from '@/utils/format'
import { paths } from '@/routes/paths'
import type {
  Application,
  ApplicationStatus,
  DateKind,
  NotificationPreferences,
  WorkspaceDate,
} from './types'

export type Stage = 'open' | 'sent' | 'decided'

export const STATUSES: readonly { value: ApplicationStatus; label: string; stage: Stage }[] = [
  { value: 'planning', label: 'Planning', stage: 'open' },
  { value: 'preparing', label: 'Preparing documents', stage: 'open' },
  { value: 'ready', label: 'Ready to apply', stage: 'open' },
  { value: 'submitted', label: 'Submitted', stage: 'sent' },
  { value: 'awaiting', label: 'Awaiting response', stage: 'sent' },
  { value: 'interview', label: 'Interview or assessment', stage: 'sent' },
  { value: 'offer', label: 'Offer received', stage: 'decided' },
  { value: 'accepted', label: 'Accepted', stage: 'decided' },
  { value: 'rejected', label: 'Rejected', stage: 'decided' },
  { value: 'withdrawn', label: 'Withdrawn', stage: 'decided' },
]
export const STAGES: readonly { value: Stage; title: string }[] = [
  { value: 'open', title: 'To do' },
  { value: 'sent', title: 'Sent' },
  { value: 'decided', title: 'Decided' },
]
export const stageOf = (s: ApplicationStatus): Stage => STATUSES.find((x) => x.value === s)!.stage
export const statusLabel = (s: ApplicationStatus) => STATUSES.find((x) => x.value === s)!.label

export const DATE_KINDS: readonly { value: DateKind; label: string; example: string }[] = [
  { value: 'english_test', label: 'English test', example: 'IELTS in Accra' },
  { value: 'interview', label: 'Interview or assessment', example: 'Online interview' },
  { value: 'follow_up', label: 'Follow-up', example: 'Ask about my application' },
  { value: 'other', label: 'Something else', example: 'Pay the application fee' },
]

// Reminders ---------------------------------------------------------------------------------

export const REMIND_DAYS = [30, 14, 7, 3, 1, 0] as const
export const USUAL_REMIND_DAYS: readonly number[] = [30, 7, 1]

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  remindDays: [...USUAL_REMIND_DAYS],
  applications: true,
  scholarships: true,
  programmes: true,
  updates: true,
  profile: true,
  email: false,
}

/** "30, 7 and 1 days before", "1 day before and on the day", "No reminders". */
export function describeReminders(days: readonly number[]): string {
  const before = [...days].filter((d) => d > 0).sort((a, b) => b - a)
  const list =
    before.length > 1 ? `${before.slice(0, -1).join(', ')} and ${before.at(-1)}` : `${before[0]}`
  const parts = [
    before.length > 0 &&
      `${list} ${before.length === 1 && before[0] === 1 ? 'day' : 'days'} before`,
    days.includes(0) && 'on the day',
  ].filter(Boolean)
  const text = parts.join(' and ')
  return text ? text[0]!.toUpperCase() + text.slice(1) : 'No reminders'
}

const DAY = 86_400_000
const atNoon = (date: string) => Date.parse(`${date.slice(0, 10)}T12:00:00Z`)
/** Today's date where the student is, as "2027-01-15". */
export function isoDay(d: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
export const daysUntil = (date: string, today = isoDay()) =>
  Math.round((atNoon(date) - atNoon(today)) / DAY)

/** "Today", "Tomorrow", "In 12 days", "3 days ago". */
export function describeDays(days: number): string {
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}

/** The next reminder that is still to come, or null. */
export function nextReminder(
  d: Pick<WorkspaceDate, 'dueOn' | 'remindDays' | 'remindersOn'>,
  today = isoDay(),
): string | null {
  if (!d.remindersOn) return null
  return (
    d.remindDays
      .map((x) => new Date(atNoon(d.dueOn) - x * DAY).toISOString().slice(0, 10))
      .filter((x) => x > today)
      .sort()[0] ?? null
  )
}

/** Where a date is looked after. */
export function dateLink(d: WorkspaceDate): string | null {
  if (d.applicationId) return paths.dashboardApplication(d.applicationId)
  if (d.source === 'programme' && d.slug) return paths.programme(d.slug)
  if (d.source === 'scholarship' && d.slug) return paths.scholarship(d.slug)
  return null
}

// Start of studies ------------------------------------------------------------------------------

/**
 * The calendar year an intake starts in. Records give a month and an academic year,
 * and universities count those differently, so the deadline decides where there is
 * one: studies start at the first such month from then on.
 */
export function startYear(month: number, academicYear: string, deadline: string | null): number {
  if (deadline) {
    const [y, m] = deadline.split('-').map(Number) as [number, number]
    return month >= m ? y : y + 1
  }
  const first = Number(academicYear.slice(0, 4))
  return month >= 7 ? first : first + 1
}

export function describeStart(a: Pick<Application, 'month' | 'year'>): string | null {
  if (!a.month && !a.year) return null
  return [a.month && monthName(a.month), a.year].filter(Boolean).join(' ')
}

/** The deadline in words, for an application that is still to be sent. */
export function describeApplicationDeadline(date: string): { text: string; urgent: boolean } {
  const days = daysUntil(date)
  if (days < 0) return { text: `The deadline was ${formatDate(date)}`, urgent: true }
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
  return { text: `Apply by ${formatDate(date)}, ${when}`, urgent: days <= 14 }
}

/** Suggestions only. What a programme asks for is on its official page. */
export const COMMON_DOCUMENTS = [
  'Passport copy',
  'Transcript of records',
  'Degree certificate',
  'English test result',
  'CV',
  'Motivation letter',
  'Recommendation letters',
  'Portfolio',
] as const
