import { describe, expect, it } from 'vitest'
import { EMPTY_CRITERIA, sameCriteria } from '@/features/matching/criteria'
import { clearDraft } from '@/features/matching/draft'
import { readDraft, writeDraft } from '@/features/matching/draft-storage'
import { checkEligibility } from '@/features/matching/eligibility'
import { DEFAULT_WEIGHTS, matchAll, matchOne, readWeights } from '@/features/matching/engine'
import { convert } from '@/features/finances/currency'
import { affordability, checkFinances, feeCategory } from '@/features/matching/finance'
import type { CandidateRequirement, MatchCriteria } from '@/features/matching/types'
import type { AcademicRecord, StudentBudget } from '@/features/student/types'
import { candidate, ctx, student } from '../fixtures/matching'

const rule = (r: Partial<CandidateRequirement>): CandidateRequirement => ({
  description: 'Entry requirement',
  level: null,
  scale: null,
  minGrade: null,
  minClass: null,
  ...r,
})
const academic = (a: Partial<AcademicRecord>): MatchCriteria =>
  student({ academic: { ...student().academic!, ...a } })
const outcome = (e: ReturnType<typeof checkEligibility>, key: string) =>
  e.checks.find((c) => c.key === key)?.outcome

describe('eligibility', () => {
  it('is met only when every requirement on record is met', () => {
    const e = checkEligibility(candidate(), student())
    expect(e.status).toBe('meets')
    expect(e.checks.map((c) => c.outcome)).toEqual(['pass', 'pass', 'pass'])
  })

  it('never compares grades on different scales', () => {
    // 4.2 out of 5.0 looks higher than 3.0 out of 4.0. It must not count.
    const e = checkEligibility(candidate(), academic({ gradingScale: 'gpa_5', gradeValue: 4.2 }))
    expect(e.status).toBe('insufficient_information')
    expect(outcome(e, 'grade')).toBe('unknown')
    expect(e.checks.find((c) => c.key === 'grade')?.text).toMatch(/don’t convert reliably/)
  })

  it('uses the minimum published for the student’s own system', () => {
    const c = candidate({
      requirements: [
        rule({ level: 'bachelor', scale: 'gpa_4', minGrade: 3 }),
        rule({ level: 'bachelor', scale: 'gpa_5', minGrade: 3.5 }),
        rule({ level: 'bachelor', scale: 'uk_honours', minClass: 'upper_second' }),
      ],
    })
    const at = (a: Partial<AcademicRecord>) => checkEligibility(c, academic(a)).status
    expect(at({ gradingScale: 'gpa_5', gradeValue: 3.5 })).toBe('meets')
    expect(at({ gradingScale: 'gpa_5', gradeValue: 2.9 })).toBe('does_not_meet')
    expect(at({ gradingScale: 'uk_honours', gradeValue: null, gradeText: 'first' })).toBe('meets')
    expect(at({ gradingScale: 'uk_honours', gradeValue: null, gradeText: 'third' })).toBe(
      'does_not_meet',
    )
    expect(at({ gradingScale: 'other', gradeValue: null, gradeText: 'AAB' })).toBe(
      'insufficient_information',
    )
  })

  it('knows that lower is better on the German scale', () => {
    const c = candidate({ requirements: [rule({ scale: 'german', minGrade: 2.5 })] })
    const at = (gradeValue: number) =>
      checkEligibility(c, academic({ gradingScale: 'german', gradeValue }))
    expect(at(1.7).status).toBe('meets')
    expect(at(2.5).status).toBe('meets')
    expect(at(2.7)).toMatchObject({ status: 'does_not_meet', nearMiss: true })
    expect(at(3.4)).toMatchObject({ status: 'does_not_meet', nearMiss: false })
  })

  it('reads a qualification and a grade in separate rows as both needed', () => {
    const c = candidate({
      requirements: [rule({ level: 'bachelor' }), rule({ scale: 'gpa_4', minGrade: 3 })],
    })
    expect(checkEligibility(c, academic({ gradeValue: 2 })).status).toBe('does_not_meet')
    expect(checkEligibility(c, academic({ qualificationLevel: 'secondary' })).status).toBe(
      'does_not_meet',
    )
    expect(checkEligibility(c, student()).status).toBe('meets')
  })

  it('does not use a degree grade for a school-leaving minimum', () => {
    const c = candidate({
      requirements: [rule({ level: 'secondary', scale: 'gpa_4', minGrade: 3.8 })],
    })
    const e = checkEligibility(c, student())
    expect(outcome(e, 'qualification')).toBe('pass')
    expect(outcome(e, 'grade')).toBe('unknown')
    expect(e.status).toBe('insufficient_information')
  })

  it('says so when requirements are missing or only text', () => {
    expect(checkEligibility(candidate({ requirements: [] }), student()).status).toBe(
      'insufficient_information',
    )
    const e = checkEligibility(
      candidate({
        requirements: [...candidate().requirements, rule({ description: 'A portfolio' })],
      }),
      student(),
    )
    expect(e.status).toBe('potentially_meets')
    expect(e.checks.at(-1)).toMatchObject({ key: 'other', text: 'A portfolio' })
  })

  it('handles every kind of English answer', () => {
    const at = (english: MatchCriteria['english'], c = candidate()) =>
      checkEligibility(c, student({ english }))
    const score = (overall: number, lowestComponent: number | null) =>
      at({ status: 'taken', scores: [{ test: 'ielts', overall, lowestComponent, takenOn: null }] })

    expect(score(6.5, 6).status).toBe('meets')
    expect(score(6, 6)).toMatchObject({ status: 'does_not_meet', nearMiss: true })
    expect(score(5, 5)).toMatchObject({ status: 'does_not_meet', nearMiss: false })
    expect(score(7, 5.5).status).toBe('does_not_meet')
    expect(outcome(score(7, null), 'english')).toBe('unknown')

    expect(at({ status: 'planned', scores: [] }).status).toBe('potentially_meets')
    expect(outcome(at({ status: 'not_yet', scores: [] }), 'english')).toBe('todo')
    // Growing up with English does not prove an exemption.
    expect(at({ status: 'first_language', scores: [] }).status).toBe('potentially_meets')
    expect(
      outcome(
        at({
          status: 'taken',
          scores: [{ test: 'duolingo', overall: 130, lowestComponent: null, takenOn: null }],
        }),
        'english',
      ),
    ).toBe('todo')

    const german = candidate({ teachingLanguages: ['German'], languages: [] })
    expect(checkEligibility(german, student()).checks.at(-1)).toMatchObject({
      label: 'Language',
      outcome: 'unknown',
    })
  })

  it('accepts any one of several tests', () => {
    const c = candidate({
      languages: [
        { test: 'ielts', overall: 7.5, component: null },
        { test: 'toefl_ibt', overall: 90, component: null },
      ],
    })
    const scores = [
      { test: 'ielts' as const, overall: 7, lowestComponent: null, takenOn: null },
      { test: 'toefl_ibt' as const, overall: 95, lowestComponent: null, takenOn: null },
    ]
    expect(checkEligibility(c, student({ english: { status: 'taken', scores } })).status).toBe(
      'meets',
    )
  })
})

describe('money', () => {
  const budget = (b: Partial<StudentBudget>): StudentBudget => ({ ...student().budget, ...b })

  it('converts through the euro and refuses to guess', () => {
    expect(convert(100, 'EUR', 'USD', ctx.rates)).toBe(125)
    expect(convert(125, 'USD', 'GHS', ctx.rates)).toBe(1250)
    expect(convert(5, 'XXX', 'XXX', ctx.rates)).toBe(5)
    expect(convert(5, 'EUR', 'XXX', ctx.rates)).toBeNull()
  })

  it('picks the fee by nationality', () => {
    expect(feeCategory('DE', 'DE')).toBe('domestic')
    expect(feeCategory('FR', 'DE')).toBe('eu_eea')
    expect(feeCategory('GH', 'DE')).toBe('international')
    expect(feeCategory('FR', 'GB')).toBe('international')
    expect(feeCategory(null, 'DE')).toBe('international')
  })

  it('falls to zero at a quarter over the limit', () => {
    expect(affordability(1000, 1000)).toBe(1)
    expect(affordability(1125, 1000)).toBe(0.5)
    expect(affordability(1250, 1000)).toBe(0)
    expect(affordability(0, 0)).toBe(1)
    expect(affordability(1, 0)).toBe(0)
  })

  it('adds living costs to the total', () => {
    // €8,000 tuition is $10,000. Living is €750 a month on average, $11,250 a year.
    const f = checkFinances(candidate(), budget({}), ctx.rates)
    expect(f).toMatchObject({ points: 1, withinBudget: true, comfortable: true })
    expect(f.tuition).toEqual({ amount: 10000, currency: 'USD', converted: true })
    expect(f.living).toEqual({ min: 9000, max: 13500, currency: 'USD' })
    const tight = checkFinances(candidate(), budget({ maxTotalPerYear: 20000 }), ctx.rates)
    expect(tight.withinBudget).toBe(false)
    expect(tight.points).toBeCloseTo(0.75)
    expect(tight.concerns).toContain('It costs more than your budget.')
  })

  it('does not call a total affordable without living costs', () => {
    const c = candidate({ living: [] })
    const f = checkFinances(c, budget({ maxTuitionPerYear: null }), ctx.rates)
    expect(f).toMatchObject({ points: null, withinBudget: false })
    expect(f.missing[0]).toMatch(/Living costs/)
    const over = checkFinances(
      c,
      budget({ maxTuitionPerYear: null, maxTotalPerYear: 8000 }),
      ctx.rates,
    )
    expect(over.points).toBe(0)
  })

  it('treats missing fees, per-credit fees and missing rates as unknown', () => {
    expect(checkFinances(candidate({ tuition: [] }), budget({}), ctx.rates).points).toBeNull()
    const perCredit = [{ ...candidate().tuition[0]!, annual: null, period: 'per_credit' as const }]
    expect(
      checkFinances(candidate({ tuition: perCredit }), budget({}), ctx.rates).points,
    ).toBeNull()
    const f = checkFinances(candidate(), budget({ currency: 'NGN' }), ctx.rates)
    expect(f.points).toBeNull()
    expect(f.tuition).toMatchObject({ currency: 'EUR', converted: false })
    expect(f.missing.join()).toMatch(/no exchange rate from EUR to NGN/)
  })

  it('says when the fee shown belongs to another group', () => {
    const f = checkFinances(candidate(), budget({ nationality: 'DE' }), ctx.rates)
    expect(f.missing[0]).toMatch(/fee for international students/)
  })

  it('counts a needed scholarship', () => {
    const none = checkFinances(candidate(), budget({ scholarshipNeed: 'required' }), ctx.rates)
    expect(none.points).toBe(0.5)
    const scholarships = [
      {
        slug: 's',
        name: 'Full award',
        funding: 'full' as const,
        coversTuition: true,
        deadline: null,
        nationalityKnown: true,
      },
    ]
    const f = checkFinances(
      candidate({ scholarships }),
      budget({
        scholarshipNeed: 'required',
        currency: null,
        maxTuitionPerYear: null,
        maxTotalPerYear: null,
      }),
      ctx.rates,
    )
    expect(f).toMatchObject({ points: 1, asked: true })
  })
})

describe('score', () => {
  const part = (r: ReturnType<typeof matchOne>, key: string) => r.parts.find((p) => p.key === key)

  it('is 100 when everything fits, and says why', () => {
    const r = matchOne(candidate(), student(), ctx)
    expect(r.score).toBe(100)
    expect(r.category).toBe('strong')
    expect(r.nextDeadline).toBe('2027-05-31')
    expect(r.parts.every((p) => p.text)).toBe(true)
  })

  it('follows the weights', () => {
    // Only the country is wrong: 10 of 100 points are lost.
    const c = candidate({ country: { ...candidate().country, id: 'kenya', region: 'Africa' } })
    expect(matchOne(c, student(), ctx).score).toBe(90)
    const weights = { academic: 0, financial: 0, programme: 50, country: 50, other: 0 }
    expect(matchOne(c, student(), { ...ctx, weights }).score).toBe(50)
  })

  it('leaves skipped questions out and counts missing facts half', () => {
    const only = {
      ...EMPTY_CRITERIA,
      goals: {
        ...EMPTY_CRITERIA.goals,
        degreeLevelId: 'master',
        subjectIds: ['data-science'],
        maxDurationMonths: 24,
      },
    }
    expect(matchOne(candidate(), only, ctx).score).toBe(100)
    const r = matchOne(candidate({ durationMonths: null }), only, ctx)
    expect(part(r, 'other')).toMatchObject({ points: 0.5, unknown: true })
    expect(r.score).toBe(Math.round((20 + 5) / 0.3))
    const nothing = { ...EMPTY_CRITERIA, goals: { ...EMPTY_CRITERIA.goals, degreeLevelId: 'm' } }
    expect(matchOne(candidate(), nothing, ctx).score).toBeNull()
  })

  it('grades how close a subject is', () => {
    const points = (subjectIds: string[], subjectId: string | null) =>
      part(
        matchOne(
          candidate({ subjectId }),
          student({ goals: { ...student().goals, subjectIds } }),
          ctx,
        ),
        'programme',
      )?.points
    expect(points(['computing'], 'data-science')).toBe(1)
    expect(points(['data-science'], 'computing')).toBe(0.6)
    expect(points(['software'], 'data-science')).toBe(0.4)
    expect(points(['law'], 'data-science')).toBe(0)
    expect(points(['law'], null)).toBe(0.5)
    expect(points([], 'law')).toBeNull()
  })

  it('never raises eligibility: a perfect fit can still be out of reach', () => {
    const r = matchOne(candidate(), academic({ gradeValue: 1.5 }), ctx)
    expect(r.score).toBeGreaterThanOrEqual(70)
    expect(r.eligibility.status).toBe('does_not_meet')
    expect(r.category).toBeNull()
  })
})

describe('recommendations', () => {
  it('sorts programmes into the five groups', () => {
    const category = (c = candidate(), m = student()) => matchOne(c, m, ctx).category
    expect(category()).toBe('strong')
    expect(category(candidate(), academic({ gradeValue: 2.8 }))).toBe('reach')
    const unknown = candidate({ requirements: [] })
    expect(category(unknown)).toBe('budget')
    const tight = student({ budget: { ...student().budget, maxTuitionPerYear: 10000 } })
    expect(category(unknown, tight)).toBe('alternative')
    const funded = candidate({
      requirements: [],
      scholarships: [
        {
          slug: 's',
          name: 'S',
          funding: 'partial',
          coversTuition: null,
          deadline: null,
          nationalityKnown: true,
        },
      ],
    })
    expect(category(funded, tight)).toBe('scholarship')
  })

  it('is stable, best first, and keeps what it ruled out', () => {
    const all = [
      candidate({ id: 'b', title: 'B' }),
      candidate({ id: 'a', title: 'A' }),
      candidate({ id: 'c', country: { ...candidate().country, id: 'kenya', region: 'Africa' } }),
      candidate({
        id: 'd',
        requirements: [rule({ level: 'master' })],
      }),
    ]
    const first = matchAll(all, student(), ctx)
    expect(first.results.map((r) => r.candidate.id)).toEqual(['a', 'b', 'c'])
    expect(first.ruledOut.map((r) => r.candidate.id)).toEqual(['d'])
    expect(matchAll([...all].reverse(), student(), ctx)).toEqual(first)
  })

  it('warns about deadlines, old tests, old records and timing', () => {
    const c = candidate({
      intakes: [{ month: 9, year: '2026/27', deadline: '2026-05-31', appliesTo: null }],
      verification: { status: 'verified', lastVerifiedAt: '2025-01-01T00:00:00Z' },
    })
    const m = student({
      academic: { ...student().academic!, graduationYear: 2028 },
      english: {
        status: 'taken',
        scores: [{ test: 'ielts', overall: 7, lowestComponent: 7, takenOn: '2024-01-01' }],
      },
    })
    const text = matchOne(c, m, ctx).concerns.join('\n')
    expect(text).toMatch(/deadlines on record have passed/)
    expect(text).toMatch(/more than two years old/)
    expect(text).toMatch(/due for a check/)
    expect(text).toMatch(/finish your current studies in 2028/)
  })

  it('ignores deadlines meant for other students', () => {
    const c = candidate({
      intakes: [
        { month: 9, year: '2027/28', deadline: '2027-07-31', appliesTo: 'eu_eea' },
        { month: 9, year: '2027/28', deadline: '2027-03-31', appliesTo: 'international' },
      ],
    })
    expect(matchOne(c, student(), ctx).nextDeadline).toBe('2027-03-31')
  })

  it('falls back to the default weights when the setting is unusable', () => {
    expect(readWeights(null)).toEqual(DEFAULT_WEIGHTS)
    expect(readWeights({ academic: 'x' })).toEqual(DEFAULT_WEIGHTS)
    expect(readWeights({ academic: -1, financial: 1, programme: 1, country: 1, other: 1 })).toEqual(
      DEFAULT_WEIGHTS,
    )
    const custom = { academic: 50, financial: 50, programme: 0, country: 0, other: 0 }
    expect(readWeights(custom)).toEqual(custom)
  })
})

describe('unsaved answers', () => {
  it('follow a guest into their account, and nobody else', () => {
    writeDraft(student(), null)
    expect(sameCriteria(readDraft('ada')!, student())).toBe(true)
    writeDraft(student(), 'ada')
    expect(readDraft('ada')).not.toBeNull()
    expect(readDraft('ben')).toBeNull()
    expect(readDraft(null)).toBeNull()
    clearDraft()
    expect(readDraft('ada')).toBeNull()
  })

  it('survive nonsense in storage', () => {
    sessionStorage.setItem('uniquest.match-answers', '{"owner":null,"criteria":{"goals":1}}')
    expect(readDraft(null)).toBeNull()
    clearDraft()
  })

  it('compare equal whatever the order', () => {
    const a = student({ goals: { ...student().goals, countryIds: ['x', 'y'] } })
    const b = student({ goals: { ...student().goals, countryIds: ['y', 'x'] } })
    expect(sameCriteria(a, b)).toBe(true)
    expect(sameCriteria(a, student())).toBe(false)
  })
})
