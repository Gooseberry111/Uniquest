import { z } from '@/lib/zod'
import { LANGUAGE_TEST_LABEL } from '@/constants/catalog'
import type { LanguageTest } from '@/types/catalog'
import { GRADING_SCALES, QUALIFICATIONS, TEST_RANGES, UK_CLASSES } from './grades'
import type {
  AcademicRecord,
  EnglishStatus,
  QualificationLevel,
  ScholarshipNeed,
  StudentBudget,
  StudentEnglish,
  StudentGoals,
} from './types'

/** Form rules and options for the student profile. The database enforces the same limits. */

export const ENGLISH_STATUSES: Record<EnglishStatus, string> = {
  first_language: 'English is my first language',
  studied_in_english: 'I studied in English',
  taken: 'I have a test score',
  planned: 'I plan to take a test',
  not_yet: 'Not yet',
}

export const SCHOLARSHIP_NEEDS: Record<ScholarshipNeed, string> = {
  required: 'I can only study with a scholarship',
  preferred: 'It would help',
  not_needed: 'I don’t need one',
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => v || null)

/** "3.4", "3,4" → 3.4. */
export function parseDecimal(text: string): number {
  return Number(text.replace(',', '.'))
}

/** "12,500", "12.500", "12 500" → 12500; "99.50", "99,50" → 99.5. */
export function parseMoney(text: string): number {
  const t = text.replace(/[\s\u00a0\u202f']/g, '')
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ''))
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'))
  return parseDecimal(t)
}

/** A number typed into a text box. Empty means "not given". */
const optionalNumber = (message = 'Enter a number', parse = parseDecimal) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null
      const n = parse(v)
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: 'custom', message })
        return z.NEVER
      }
      return n
    })

const optionalYear = (min: number, max: number) =>
  optionalNumber('Enter a year').refine(
    (n) => n === null || (Number.isInteger(n) && n >= min && n <= max),
    `Enter a year between ${min} and ${max}`,
  )

const choice = <T extends string>(labels: Record<T, unknown>) =>
  z.string().transform((v) => (Object.hasOwn(labels, v) ? (v as T) : null))

const THIS_YEAR = new Date().getFullYear()
export const INTAKE_YEARS = Array.from({ length: 5 }, (_, i) => THIS_YEAR + i)
export const MAX_CHOICES = 10

// Goals ------------------------------------------------------------------------------

export const goalsSchema = z.object({
  degreeLevelId: z.string().min(1, 'Choose the degree you want to study'),
  countryIds: z.array(z.string()).max(MAX_CHOICES, `Choose up to ${MAX_CHOICES} countries`),
  subjectIds: z.array(z.string()).max(MAX_CHOICES, `Choose up to ${MAX_CHOICES} subjects`),
  intakeMonth: optionalNumber(),
  intakeYear: optionalNumber(),
  maxDurationMonths: optionalNumber(),
  institutionType: choice({ public: 1, private: 1 }),
})
export type GoalsInput = z.input<typeof goalsSchema>

export const goalsToForm = (g: StudentGoals): GoalsInput => ({
  degreeLevelId: g.degreeLevelId ?? '',
  countryIds: g.countryIds,
  subjectIds: g.subjectIds,
  intakeMonth: String(g.intakeMonth ?? ''),
  intakeYear: String(g.intakeYear ?? ''),
  maxDurationMonths: String(g.maxDurationMonths ?? ''),
  institutionType: g.institutionType ?? '',
})

// Academic background -------------------------------------------------------------------

export const academicSchema = z
  .object({
    qualificationLevel: z
      .string()
      .refine((v) => Object.hasOwn(QUALIFICATIONS, v), 'Choose your qualification')
      .transform((v) => v as QualificationLevel),
    fieldOfStudy: optionalText(120),
    gradingScale: choice(GRADING_SCALES),
    grade: z.string().trim().max(120, 'Keep this under 120 characters'),
    graduationYear: optionalYear(1950, THIS_YEAR + 8),
  })
  .transform((v, ctx): AcademicRecord => {
    const base = {
      qualificationLevel: v.qualificationLevel,
      fieldOfStudy: v.fieldOfStudy,
      gradingScale: v.gradingScale,
      graduationYear: v.graduationYear,
    }
    const fail = (path: string, message: string) => {
      ctx.addIssue({ code: 'custom', path: [path], message })
      return { ...base, gradeValue: null, gradeText: null }
    }
    if (!v.grade) return { ...base, gradeValue: null, gradeText: null }
    if (!v.gradingScale) return fail('gradingScale', 'Choose the scale your grade is on')
    if (v.gradingScale === 'other') return { ...base, gradeValue: null, gradeText: v.grade }
    if (v.gradingScale === 'uk_honours')
      return Object.hasOwn(UK_CLASSES, v.grade)
        ? { ...base, gradeValue: null, gradeText: v.grade }
        : fail('grade', 'Choose your class')
    const [min, max] = GRADING_SCALES[v.gradingScale].range!
    const n = parseDecimal(v.grade)
    if (!Number.isFinite(n) || n < min || n > max)
      return fail('grade', `Enter a number between ${min} and ${max}`)
    return { ...base, gradeValue: Math.round(n * 100) / 100, gradeText: null }
  })
export type AcademicInput = z.input<typeof academicSchema>

export const academicToForm = (a: AcademicRecord | null): AcademicInput => ({
  qualificationLevel: a?.qualificationLevel ?? '',
  fieldOfStudy: a?.fieldOfStudy ?? '',
  gradingScale: a?.gradingScale ?? '',
  grade: String(a?.gradeValue ?? a?.gradeText ?? ''),
  graduationYear: String(a?.graduationYear ?? ''),
})

// English ------------------------------------------------------------------------------

const scoreSchema = z
  .object({
    test: z
      .string()
      .refine((v) => Object.hasOwn(LANGUAGE_TEST_LABEL, v), 'Choose a test')
      .transform((v) => v as LanguageTest),
    overall: optionalNumber(),
    lowestComponent: optionalNumber(),
    takenOn: z.string().transform((v) => v || null),
  })
  .transform((v, ctx) => {
    const [min, max] = TEST_RANGES[v.test] ?? [0, 1000]
    const check = (key: 'overall' | 'lowestComponent', n: number | null) => {
      if (n !== null && (n < min || n > max))
        ctx.addIssue({ code: 'custom', path: [key], message: `Between ${min} and ${max}` })
    }
    if (v.overall === null)
      ctx.addIssue({ code: 'custom', path: ['overall'], message: 'Enter your overall score' })
    check('overall', v.overall)
    check('lowestComponent', v.lowestComponent)
    if (v.takenOn && v.takenOn > new Date().toISOString().slice(0, 10))
      ctx.addIssue({ code: 'custom', path: ['takenOn'], message: 'This date is in the future' })
    return { ...v, overall: v.overall ?? 0 }
  })

export const englishSchema = z
  .object({
    status: z
      .string()
      .refine((v) => Object.hasOwn(ENGLISH_STATUSES, v), 'Choose the option that fits you')
      .transform((v) => v as EnglishStatus),
    scores: z.array(scoreSchema).max(6),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'taken' && v.scores.length === 0)
      ctx.addIssue({ code: 'custom', path: ['status'], message: 'Add at least one test score' })
    const seen = new Set<string>()
    v.scores.forEach((s, i) => {
      if (seen.has(s.test))
        ctx.addIssue({ code: 'custom', path: ['scores', i, 'test'], message: 'Already added' })
      seen.add(s.test)
    })
  })
export type EnglishInput = z.input<typeof englishSchema>

export const EMPTY_SCORE = { test: 'ielts', overall: '', lowestComponent: '', takenOn: '' }

export const englishToForm = (e: StudentEnglish): EnglishInput => ({
  status: e.status ?? '',
  scores: e.scores.map((s) => ({
    test: s.test,
    overall: String(s.overall),
    lowestComponent: String(s.lowestComponent ?? ''),
    takenOn: s.takenOn ?? '',
  })),
})

// Budget and funding -----------------------------------------------------------------------

const money = optionalNumber('Enter an amount', parseMoney).refine(
  (n) => n === null || (n >= 0 && n < 1e10),
  'Enter an amount of 0 or more',
)

export const budgetSchema = z
  .object({
    nationality: z.string().transform((v) => (/^[A-Z]{2}$/.test(v) ? v : null)),
    currency: z.string().transform((v) => (/^[A-Z]{3}$/.test(v) ? v : null)),
    maxTuitionPerYear: money,
    maxTotalPerYear: money,
    scholarshipNeed: choice(SCHOLARSHIP_NEEDS),
  })
  .superRefine((v, ctx) => {
    if (!v.currency && (v.maxTuitionPerYear !== null || v.maxTotalPerYear !== null))
      ctx.addIssue({ code: 'custom', path: ['currency'], message: 'Choose the currency' })
    if (
      v.maxTuitionPerYear !== null &&
      v.maxTotalPerYear !== null &&
      v.maxTotalPerYear < v.maxTuitionPerYear
    )
      ctx.addIssue({
        code: 'custom',
        path: ['maxTotalPerYear'],
        message:
          'Your total budget includes tuition, so it can’t be lower than your tuition budget',
      })
  })
export type BudgetInput = z.input<typeof budgetSchema>

export const budgetToForm = (b: StudentBudget): BudgetInput => ({
  nationality: b.nationality ?? '',
  currency: b.currency ?? '',
  maxTuitionPerYear: String(b.maxTuitionPerYear ?? ''),
  maxTotalPerYear: String(b.maxTotalPerYear ?? ''),
  scholarshipNeed: b.scholarshipNeed ?? '',
})
