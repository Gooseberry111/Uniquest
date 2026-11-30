import { describe, expect, it } from 'vitest'
import { fundingLabel, initials } from '@/utils/display'
import {
  describeDeadline,
  describeFreshness,
  formatDate,
  formatDuration,
  formatFee,
  formatMoney,
  formatMonthList,
  pluralize,
} from '@/utils/format'

describe('money', () => {
  it('formats whole amounts without decimals', () => {
    expect(formatMoney(6000, 'EUR')).toBe('€6,000')
    expect(formatMoney(28666.67, 'GBP')).toBe('£28,667')
  })
  it('keeps decimals for small fractional amounts', () => {
    expect(formatMoney(75.5, 'EUR')).toBe('€75.50')
  })
  it('falls back gracefully for unknown currencies', () => {
    expect(formatMoney(100, 'ZZZZ')).toBe('100 ZZZZ')
  })
  it('describes fees with their billing period', () => {
    expect(formatFee(3000, 'EUR', 'per_semester')).toBe('€3,000 per semester')
    expect(formatFee(0, 'EUR', 'per_year')).toBe('No tuition fee')
  })
})

describe('durations and dates', () => {
  it('formats programme durations', () => {
    expect(formatDuration(12)).toBe('1 year')
    expect(formatDuration(24)).toBe('2 years')
    expect(formatDuration(18)).toBe('18 months')
    expect(formatDuration(null)).toBeNull()
    expect(formatDuration(0)).toBeNull()
  })
  it('formats calendar dates without timezone drift', () => {
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
  })
  it('lists intake months', () => {
    expect(formatMonthList([9, 2])).toBe('September, February')
    expect(formatMonthList([])).toBeNull()
  })
  it('pluralizes', () => {
    expect(pluralize(1, 'programme')).toBe('1 programme')
    expect(pluralize(1200, 'university', 'universities')).toBe('1,200 universities')
  })
})

describe('describeDeadline', () => {
  const today = new Date(2026, 10, 30) // 30 Nov 2026
  it('handles missing, closed, today, soon and open deadlines', () => {
    expect(describeDeadline(null, today).kind).toBe('none')
    expect(describeDeadline('2026-11-29', today)).toMatchObject({ kind: 'closed' })
    expect(describeDeadline('2026-11-30', today)).toMatchObject({
      kind: 'soon',
      label: 'Closes today',
    })
    expect(describeDeadline('2026-12-01', today)).toMatchObject({
      kind: 'soon',
      label: 'Closes in 1 day',
    })
    expect(describeDeadline('2026-12-30', today)).toMatchObject({ kind: 'soon', days: 30 })
    expect(describeDeadline('2027-05-31', today)).toMatchObject({
      kind: 'open',
      label: 'Deadline 31 May 2027',
    })
  })
})

describe('describeFreshness', () => {
  const today = new Date('2026-11-30T12:00:00Z')
  it('marks recent verifications as verified', () => {
    expect(describeFreshness('verified', '2026-10-02T10:00:00Z', today)).toEqual({
      kind: 'verified',
      label: 'Verified Oct 2026',
    })
  })
  it('never shows outdated data as current', () => {
    expect(describeFreshness('verified', '2025-06-01T00:00:00Z', today).kind).toBe('due')
    expect(describeFreshness('needs_updating', '2026-11-01T00:00:00Z', today).kind).toBe('due')
  })
  it('is explicit when the date or status is unknown', () => {
    expect(describeFreshness('verified', null, today).label).toBe('Verification date unavailable')
    expect(describeFreshness('draft', null, today).kind).toBe('unknown')
  })
})

describe('display helpers', () => {
  it('builds monograms from capitalised words', () => {
    expect(initials('Technical University of Munich')).toBe('TUM')
    expect(initials('université paris')).toBe('')
  })
  it('only labels funding when an amount is published', () => {
    expect(fundingLabel({ amount: 10000, currency: 'EUR', amountPeriod: 'per year' })).toBe(
      '€10,000 per year',
    )
    expect(fundingLabel({ amount: null, currency: null, amountPeriod: null })).toBeNull()
  })
})
