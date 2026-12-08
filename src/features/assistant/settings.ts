import { z } from '@/lib/zod'
import type { References } from '@/features/matching/criteria'
import type { MatchCriteria } from '@/features/matching/types'
import {
  academicSchema,
  academicToForm,
  budgetSchema,
  englishSchema,
} from '@/features/student/schemas'
import { regionSlug, type Region } from '@/constants/catalog'

/** What the assistant understood. Mirrors supabase/functions/assistant/index.ts. */
export const settingsSchema = z.object({
  intent: z.enum([
    'match',
    'programmes',
    'universities',
    'scholarships',
    'compare',
    'country_costs',
    'help',
    'off_topic',
  ]),
  degreeLevel: z.enum(['bachelor', 'master', 'phd']).nullable().catch(null),
  subjects: z.array(z.string()),
  countries: z.array(z.string()),
  regions: z.array(z.string()),
  institutionType: z.enum(['public', 'private']).nullable(),
  intakeMonth: z.number().nullable(),
  intakeYear: z.number().nullable(),
  maxDurationMonths: z.number().nullable(),
  qualification: z.string().nullable(),
  gradingScale: z.string().nullable(),
  grade: z.string().nullable(),
  graduationYear: z.number().nullable(),
  englishStatus: z.string().nullable(),
  englishScores: z.array(z.object({ test: z.string(), overall: z.number() })),
  nationality: z.string().nullable(),
  currency: z.string().nullable(),
  maxTuitionPerYear: z.number().nullable(),
  maxTotalPerYear: z.number().nullable(),
  scholarshipNeed: z.string().nullable(),
  universityNames: z.array(z.string()),
  sort: z.enum(['best', 'cheapest', 'deadline']),
  unclear: z
    .enum(['degree_level', 'grading_scale', 'currency', 'country', 'university'])
    .nullable(),
})
export type AssistantSettings = z.infer<typeof settingsSchema>

/** Countries named directly plus every country in the regions named. */
export function countriesOf(s: AssistantSettings, refs: References) {
  return refs.countries.filter(
    (c) => s.countries.includes(c.slug) || s.regions.includes(regionSlug(c.region as Region)),
  )
}

/**
 * The student's answers, with what they said in the chat on top. Everything goes
 * through the same rules as the forms; whatever doesn't pass is left out and named.
 */
export function applySettings(
  s: AssistantSettings,
  base: MatchCriteria,
  refs: References,
): { criteria: MatchCriteria; ignored: string[] } {
  const ignored: string[] = []
  const countries = countriesOf(s, refs).map((c) => c.id)
  const subjects = refs.subjects.filter((x) => s.subjects.includes(x.slug)).map((x) => x.id)
  const goals = {
    degreeLevelId:
      refs.levels.find((l) => l.code === s.degreeLevel)?.id ?? base.goals.degreeLevelId,
    countryIds: countries.length ? countries : base.goals.countryIds,
    subjectIds: subjects.length ? subjects : base.goals.subjectIds,
    intakeMonth: s.intakeMonth ?? base.goals.intakeMonth,
    intakeYear: s.intakeYear ?? base.goals.intakeYear,
    maxDurationMonths: s.maxDurationMonths ?? base.goals.maxDurationMonths,
    institutionType: s.institutionType ?? base.goals.institutionType,
  }

  let academic = base.academic
  const level = s.qualification ?? base.academic?.qualificationLevel
  if (level && (s.qualification || s.grade || s.graduationYear)) {
    const form = academicToForm(base.academic)
    // A new qualification makes the old grade meaningless.
    const keep = !s.qualification || s.qualification === base.academic?.qualificationLevel
    const parsed = academicSchema.safeParse({
      qualificationLevel: level,
      fieldOfStudy: keep ? form.fieldOfStudy : '',
      gradingScale: s.grade ? (s.gradingScale ?? '') : keep ? form.gradingScale : '',
      grade: s.grade && s.gradingScale ? s.grade : s.grade || !keep ? '' : form.grade,
      graduationYear: String(s.graduationYear ?? (keep ? form.graduationYear : '')),
    })
    if (parsed.success) academic = parsed.data
    else ignored.push('your grade')
  }

  let english = base.english
  if (s.englishScores.length || s.englishStatus) {
    const parsed = englishSchema.safeParse({
      status: s.englishScores.length ? 'taken' : s.englishStatus,
      scores: s.englishScores.map((x) => {
        const known = base.english.scores.find((k) => k.test === x.test && k.overall === x.overall)
        return {
          test: x.test,
          overall: String(x.overall),
          lowestComponent: String(known?.lowestComponent ?? ''),
          takenOn: known?.takenOn ?? '',
        }
      }),
    })
    if (parsed.success) english = parsed.data
    else ignored.push('your English score')
  }

  let budget = {
    ...base.budget,
    nationality: s.nationality ?? base.budget.nationality,
    scholarshipNeed:
      (s.scholarshipNeed as MatchCriteria['budget']['scholarshipNeed']) ??
      base.budget.scholarshipNeed,
  }
  if (s.maxTuitionPerYear !== null || s.maxTotalPerYear !== null) {
    const parsed = budgetSchema.safeParse({
      nationality: budget.nationality ?? '',
      currency: s.currency ?? base.budget.currency ?? '',
      maxTuitionPerYear: String(s.maxTuitionPerYear ?? ''),
      maxTotalPerYear: String(s.maxTotalPerYear ?? ''),
      scholarshipNeed: budget.scholarshipNeed ?? '',
    })
    if (parsed.success) budget = parsed.data
    else ignored.push('your budget')
  }
  return { criteria: { goals, academic, english, budget }, ignored }
}
