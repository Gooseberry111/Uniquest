import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  daysUntil,
  describeDays,
  describeReminders,
  nextReminder,
  startYear,
  STATUSES,
} from '@/features/workspace/labels'
import { pendingSave } from '@/features/workspace/pending-save'
import { filterSaved, type SavedRecord } from '@/features/workspace/saved-records'
import { intakeLabel, suggestSchedule, type Intake } from '@/features/workspace/schedule'

const intake = (over: Partial<Intake>): Intake => ({
  id: 'i',
  intakeMonth: 9,
  academicYear: '2027/28',
  applicationsOpen: null,
  applicationDeadline: null,
  appliesTo: null,
  notes: null,
  ...over,
})

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 5, 23, 30) })
  sessionStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('dates and reminders', () => {
  it('count whole days in the student’s own time', () => {
    expect(daysUntil('2026-12-05')).toBe(0)
    expect(daysUntil('2026-12-06')).toBe(1)
    expect(daysUntil('2027-01-15')).toBe(41)
    // Across the change to summer time.
    expect(daysUntil('2027-03-29', '2027-03-27')).toBe(2)
    expect([0, 1, -1, 12, -3].map(describeDays)).toEqual([
      'Today',
      'Tomorrow',
      'Yesterday',
      'In 12 days',
      '3 days ago',
    ])
  })

  it('describe the chosen days', () => {
    expect(describeReminders([1, 30, 7])).toBe('30, 7 and 1 days before')
    expect(describeReminders([1])).toBe('1 day before')
    expect(describeReminders([7, 0])).toBe('7 days before and on the day')
    expect(describeReminders([0])).toBe('On the day')
    expect(describeReminders([])).toBe('No reminders')
  })

  it('find the next reminder that is still to come', () => {
    const d = { dueOn: '2026-12-12', remindDays: [30, 7, 1], remindersOn: true }
    // The one for 7 days before is today, so it is already there.
    expect(nextReminder(d)).toBe('2026-12-11')
    expect(nextReminder({ ...d, dueOn: '2027-01-15' })).toBe('2026-12-16')
    expect(nextReminder({ ...d, remindersOn: false })).toBeNull()
    expect(nextReminder({ ...d, remindDays: [] })).toBeNull()
    expect(nextReminder({ ...d, dueOn: '2026-12-01' })).toBeNull()
  })
})

describe('applications', () => {
  it('know every status in the specification', () => {
    expect(STATUSES.map((s) => s.label)).toEqual([
      'Planning',
      'Preparing documents',
      'Ready to apply',
      'Submitted',
      'Awaiting response',
      'Interview or assessment',
      'Offer received',
      'Accepted',
      'Rejected',
      'Withdrawn',
    ])
  })

  it('work out the year studies start in', () => {
    expect(startYear(8, '2027/28', '2027-01-15')).toBe(2027)
    expect(startYear(10, '2027/28', '2026-12-02')).toBe(2027)
    expect(startYear(3, '2027/28', '2026-12-08')).toBe(2027)
    expect(startYear(7, '2027/28', '2027-07-04')).toBe(2027)
    expect(startYear(2, '2027/28', null)).toBe(2028)
    expect(startYear(9, '2027/28', null)).toBe(2027)
  })

  it('start from the first open intake for this kind of student', () => {
    const intakes = [
      intake({ id: 'closed', applicationDeadline: '2026-12-01' }),
      intake({ id: 'eu', appliesTo: 'eu_eea', applicationDeadline: '2027-01-01' }),
      intake({ id: 'later', applicationDeadline: '2027-03-01' }),
      intake({ id: 'mine', appliesTo: 'international', applicationDeadline: '2027-01-15' }),
    ]
    expect(suggestSchedule(intakes, 'international')).toEqual({
      intakeId: 'mine',
      month: 9,
      year: 2027,
      deadline: '2027-01-15',
      remindDays: null,
    })
    expect(suggestSchedule(intakes, 'eu_eea').intakeId).toBe('eu')
    expect(suggestSchedule([intakes[0]!], 'domestic').intakeId).toBeNull()
    expect(intakeLabel(intakes[3]!)).toBe(
      'September 2027, apply by 15 Jan 2027, International students',
    )
  })
})

describe('saved items', () => {
  const item = (name: string, over: Partial<SavedRecord<null>>): SavedRecord<null> => ({
    id: name,
    savedAt: '2026-12-01T10:00:00Z',
    name,
    country: null,
    levels: ['master'],
    deadline: null,
    tuitionEur: null,
    text: name.toLowerCase(),
    record: null,
    ...over,
  })
  const list = [
    item('Alpha', { tuitionEur: 9000, deadline: '2026-11-01', savedAt: '2026-12-03T10:00:00Z' }),
    item('Beta', { deadline: '2027-03-01', levels: ['bachelor'] }),
    item('Gamma', { tuitionEur: 2000, deadline: '2027-01-15' }),
    item('Delta', { country: { slug: 'sweden', name: 'Sweden', iso2: 'SE' } }),
  ]
  const names = (f: Partial<Parameters<typeof filterSaved>[1]>) =>
    filterSaved(list, { q: '', country: '', level: '', sort: 'name', ...f }).map((r) => r.name)

  it('are sorted, with unknown and passed values last', () => {
    expect(names({ sort: 'recent' })).toEqual(['Alpha', 'Beta', 'Delta', 'Gamma'])
    expect(names({ sort: 'deadline' })).toEqual(['Gamma', 'Beta', 'Alpha', 'Delta'])
    expect(names({ sort: 'tuition' })).toEqual(['Gamma', 'Alpha', 'Beta', 'Delta'])
  })

  it('are filtered', () => {
    expect(names({ country: 'sweden' })).toEqual(['Delta'])
    expect(names({ level: 'bachelor' })).toEqual(['Beta'])
    expect(names({ q: ' TA el' })).toEqual(['Delta'])
  })

  it('remember what a guest clicked, once and for a short while', () => {
    pendingSave.remember('programmes', 'p1')
    expect(pendingSave.take('programmes', 'p2')).toBe(false)
    expect(pendingSave.take('programmes', 'p1')).toBe(true)
    expect(pendingSave.take('programmes', 'p1')).toBe(false)
    pendingSave.remember('programmes', 'p1')
    vi.advanceTimersByTime(16 * 60_000)
    expect(pendingSave.take('programmes', 'p1')).toBe(false)
  })
})
