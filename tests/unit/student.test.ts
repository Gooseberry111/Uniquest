import { describe, expect, it } from 'vitest'
import { AuthError, toAuthError } from '@/features/authentication/auth-context'
import { emailSchema, newPasswordSchema } from '@/features/authentication/password'
import { profileCompletion } from '@/features/student/completion'
import { describeGrade } from '@/features/student/grades'
import {
  academicSchema,
  academicToForm,
  budgetSchema,
  budgetToForm,
  englishSchema,
  englishToForm,
  goalsSchema,
  parseMoney,
} from '@/features/student/schemas'
import type { StudentProfile } from '@/features/student/types'

const EMPTY: StudentProfile = {
  goals: {
    degreeLevelId: null,
    countryIds: [],
    subjectIds: [],
    intakeMonth: null,
    intakeYear: null,
    maxDurationMonths: null,
    institutionType: null,
  },
  academic: null,
  english: { status: null, scores: [] },
  budget: {
    nationality: null,
    currency: null,
    maxTuitionPerYear: null,
    maxTotalPerYear: null,
    scholarshipNeed: null,
  },
  onboardingCompletedAt: null,
}

/** "path: message" for every problem found, or [] when the input is fine. */
const problems = (result: {
  error?: { issues: { path: PropertyKey[]; message: string }[] }
}): string[] => (result.error?.issues ?? []).map((i) => `${i.path.join('.')}: ${i.message}`)

describe('money', () => {
  it.each([
    ['12500', 12500],
    ['12,500', 12500],
    ['12.500', 12500],
    ['12 500', 12500],
    ['1,250,000', 1250000],
    ['1.250,50', 1250.5],
    ['99.50', 99.5],
    ['99,50', 99.5],
  ])('reads %s', (text, amount) => {
    expect(parseMoney(text)).toBe(amount)
  })

  it('does not guess at anything else', () => {
    expect(parseMoney('about 5000')).toBeNaN()
    expect(parseMoney('1,2,3')).toBeNaN()
  })
})

describe('academic background', () => {
  const form = {
    qualificationLevel: 'bachelor',
    fieldOfStudy: ' Physics ',
    gradingScale: '',
    grade: '',
    graduationYear: '2025',
  }
  const check = (gradingScale: string, grade: string) =>
    academicSchema.safeParse({ ...form, gradingScale, grade })

  it.each([
    ['gpa_4', '3.4', 3.4],
    ['gpa_5', '4,2', 4.2],
    ['german', '1.7', 1.7],
    ['percentage', '72', 72],
    ['ib_45', '36', 36],
  ])('accepts a grade on %s', (scale, grade, value) => {
    expect(check(scale, grade).data).toMatchObject({ gradeValue: value, gradeText: null })
  })

  it.each([
    ['gpa_4', '4.2'],
    ['german', '0.7'],
    ['percentage', '101'],
    ['cgpa_10', 'good'],
  ])('refuses %s %s instead of converting it', (scale, grade) => {
    expect(problems(check(scale, grade))[0]).toMatch(/^grade: Enter a number between/)
  })

  it('never keeps a grade without its scale', () => {
    expect(problems(check('', '3.4'))).toEqual(['gradingScale: Choose the scale your grade is on'])
  })

  it('keeps written grades as text', () => {
    expect(check('other', 'WAEC 6 credits').data).toMatchObject({
      gradeValue: null,
      gradeText: 'WAEC 6 credits',
    })
    expect(check('uk_honours', 'upper_second').data).toMatchObject({ gradeText: 'upper_second' })
    expect(problems(check('uk_honours', 'brilliant'))).toEqual(['grade: Choose your class'])
  })

  it('survives a round trip through the form', () => {
    const saved = check('gpa_5', '4.2').data!
    expect(academicSchema.parse(academicToForm(saved))).toEqual(saved)
    expect(describeGrade(saved)).toBe('4.2 (GPA or CGPA out of 5.0)')
  })
})

describe('English', () => {
  const score = { test: 'ielts', overall: '7.5', lowestComponent: '', takenOn: '' }

  it('checks each score against its own test', () => {
    expect(englishSchema.safeParse({ status: 'taken', scores: [score] }).success).toBe(true)
    expect(
      problems(englishSchema.safeParse({ status: 'taken', scores: [{ ...score, overall: '95' }] })),
    ).toEqual(['scores.0.overall: Between 0 and 9'])
    expect(
      englishSchema.safeParse({
        status: 'taken',
        scores: [{ ...score, test: 'toefl_ibt', overall: '95' }],
      }).success,
    ).toBe(true)
  })

  it('refuses missing scores, repeated tests and future dates', () => {
    const parse = (scores: unknown[]) =>
      problems(englishSchema.safeParse({ status: 'taken', scores }))
    expect(parse([])).toEqual(['status: Add at least one test score'])
    expect(parse([score, score])).toEqual(['scores.1.test: Already added'])
    expect(parse([{ ...score, takenOn: '2999-01-01' }])).toEqual([
      'scores.0.takenOn: This date is in the future',
    ])
  })

  it('survives a round trip through the form', () => {
    const saved = englishSchema.parse({ status: 'taken', scores: [score] })
    expect(englishSchema.parse(englishToForm(saved))).toEqual(saved)
  })
})

describe('goals and budget', () => {
  it('needs a degree level and limits choices', () => {
    const form = {
      degreeLevelId: '',
      countryIds: Array.from({ length: 11 }, (_, i) => String(i)),
      subjectIds: [],
      intakeMonth: '',
      intakeYear: '',
      maxDurationMonths: '',
      institutionType: '',
    }
    expect(problems(goalsSchema.safeParse(form))).toEqual([
      'degreeLevelId: Choose the degree you want to study',
      'countryIds: Choose up to 10 countries',
    ])
  })

  it('never keeps an amount without a currency, or a total below tuition', () => {
    const form = {
      nationality: 'GH',
      currency: '',
      maxTuitionPerYear: '12,500',
      maxTotalPerYear: '',
      scholarshipNeed: 'preferred',
    }
    expect(problems(budgetSchema.safeParse(form))).toEqual(['currency: Choose the currency'])
    expect(
      problems(budgetSchema.safeParse({ ...form, currency: 'USD', maxTotalPerYear: '9000' }))[0],
    ).toMatch(/^maxTotalPerYear/)
    const saved = budgetSchema.parse({ ...form, currency: 'USD' })
    expect(saved).toMatchObject({ maxTuitionPerYear: 12500, maxTotalPerYear: null })
    expect(budgetSchema.parse(budgetToForm(saved))).toEqual(saved)
  })
})

describe('profile completion', () => {
  it('starts at zero and points at the first section', () => {
    expect(profileCompletion(EMPTY)).toMatchObject({ percent: 0, next: 'goals' })
  })

  it('counts answers, not optional extras', () => {
    const full: StudentProfile = {
      ...EMPTY,
      goals: {
        ...EMPTY.goals,
        degreeLevelId: 'm',
        subjectIds: ['s'],
        countryIds: ['c'],
        intakeYear: 2027,
      },
      academic: {
        qualificationLevel: 'bachelor',
        fieldOfStudy: null,
        gradingScale: 'gpa_5',
        gradeValue: 0,
        gradeText: null,
        graduationYear: 2025,
      },
      english: { status: 'not_yet', scores: [] },
      budget: {
        nationality: 'GH',
        currency: 'USD',
        maxTuitionPerYear: 0,
        maxTotalPerYear: null,
        scholarshipNeed: 'required',
      },
    }
    expect(profileCompletion(full)).toMatchObject({ percent: 100, next: null })
    const gap = profileCompletion({ ...full, goals: { ...full.goals, subjectIds: [] } })
    expect(gap.percent).toBeLessThan(100)
    expect(gap).toMatchObject({ next: 'goals', sections: { goals: 'partial' } })
  })
})

describe('account rules', () => {
  it('asks for 8 characters with mixed case and a number', () => {
    expect(newPasswordSchema.safeParse('Harbour2027light').success).toBe(true)
    for (const weak of ['Abc1', 'harbour2027', 'HARBOUR2027', 'HarbourLight'])
      expect(newPasswordSchema.safeParse(weak).success, weak).toBe(false)
  })

  it('tidies email addresses', () => {
    expect(emailSchema.parse('  Nana@Example.ORG ')).toBe('nana@example.org')
    expect(emailSchema.safeParse('nana@').success).toBe(false)
  })

  it('explains sign-in problems without leaking server details', () => {
    expect(toAuthError({ code: 'email_not_confirmed', message: 'x' }).code).toBe(
      'email_not_confirmed',
    )
    expect(toAuthError({ message: 'Invalid login credentials' }).code).toBe('invalid_credentials')
    expect(toAuthError(new TypeError('Failed to fetch')).message).toMatch(/check your connection/i)
    const odd = toAuthError({ message: 'relation auth.users is broken' }, 'Please try again.')
    expect(odd).toBeInstanceOf(AuthError)
    expect(odd.message).toBe('Please try again.')
  })
})
