import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import type {
  AcademicRecord,
  StudentBudget,
  StudentEnglish,
  StudentGoals,
  StudentProfile,
} from '@/features/student/types'

/**
 * The signed-in student's own data. Row Level Security limits every request to
 * the caller's rows, so there is no user id to pass (or to get wrong).
 */

type Row = Record<string, unknown>

export class StudentDataError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'StudentDataError'
  }
}

async function run<T = unknown>(
  fn: (db: SupabaseClient) => PromiseLike<{ data: unknown; error: unknown }>,
  failure: string,
): Promise<T> {
  try {
    const { data, error } = await fn(await getSupabase())
    if (error) throw error
    return data as T
  } catch (error) {
    const message = (error as { message?: string }).message ?? ''
    throw new StudentDataError(
      error instanceof TypeError || /fetch|network/i.test(message)
        ? 'We couldn’t reach Uniquest. Check your connection and try again.'
        : failure,
      error,
    )
  }
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
const LOAD_FAILED = 'We couldn’t load your profile. Please try again.'
const SAVE_FAILED = 'We couldn’t save your changes. Please try again.'

export async function getStudentProfile(): Promise<StudentProfile> {
  const [prefs, academic, countries, subjects, scores] = await Promise.all([
    run<Row | null>((db) => db.from('student_preferences').select('*').maybeSingle(), LOAD_FAILED),
    run<Row | null>((db) => db.from('academic_records').select('*').maybeSingle(), LOAD_FAILED),
    run<Row[]>((db) => db.from('student_preferred_countries').select('country_id'), LOAD_FAILED),
    run<Row[]>(
      (db) => db.from('student_preferred_subjects').select('subject_category_id'),
      LOAD_FAILED,
    ),
    run<Row[]>((db) => db.from('student_language_scores').select('*'), LOAD_FAILED),
  ])
  return {
    goals: {
      degreeLevelId: (prefs?.degree_level_id as string | null) ?? null,
      countryIds: countries.map((c) => String(c.country_id)),
      subjectIds: subjects.map((s) => String(s.subject_category_id)),
      intakeMonth: num(prefs?.intake_month),
      intakeYear: num(prefs?.intake_year),
      maxDurationMonths: num(prefs?.max_duration_months),
      institutionType: (prefs?.institution_type as StudentGoals['institutionType']) ?? null,
    },
    academic: academic && {
      qualificationLevel: academic.qualification_level as AcademicRecord['qualificationLevel'],
      fieldOfStudy: (academic.field_of_study as string | null) ?? null,
      gradingScale: (academic.grading_scale as AcademicRecord['gradingScale']) ?? null,
      gradeValue: num(academic.grade_value),
      gradeText: (academic.grade_text as string | null) ?? null,
      graduationYear: num(academic.graduation_year),
    },
    english: {
      status: (prefs?.english_status as StudentEnglish['status']) ?? null,
      scores: scores.map((s) => ({
        test: s.test as StudentEnglish['scores'][number]['test'],
        overall: Number(s.overall),
        lowestComponent: num(s.lowest_component),
        takenOn: (s.taken_on as string | null) ?? null,
      })),
    },
    budget: {
      nationality: (prefs?.nationality_iso2 as string | null) ?? null,
      currency: (prefs?.budget_currency as string | null) ?? null,
      maxTuitionPerYear: num(prefs?.max_tuition_per_year),
      maxTotalPerYear: num(prefs?.max_total_per_year),
      scholarshipNeed: (prefs?.scholarship_need as StudentBudget['scholarshipNeed']) ?? null,
    },
    onboardingCompletedAt: (prefs?.onboarding_completed_at as string | null) ?? null,
  }
}

export async function saveGoals(g: StudentGoals): Promise<void> {
  await run(
    (db) =>
      db.rpc('save_study_goals', {
        p_degree_level: g.degreeLevelId,
        p_countries: g.countryIds,
        p_subjects: g.subjectIds,
        p_intake_month: g.intakeMonth,
        p_intake_year: g.intakeYear,
        p_max_duration_months: g.maxDurationMonths,
        p_institution_type: g.institutionType,
      }),
    SAVE_FAILED,
  )
}

export async function saveAcademic(a: AcademicRecord, userId: string): Promise<void> {
  await run(
    (db) =>
      db.from('academic_records').upsert(
        {
          user_id: userId,
          qualification_level: a.qualificationLevel,
          field_of_study: a.fieldOfStudy,
          grading_scale: a.gradingScale,
          grade_value: a.gradeValue,
          grade_text: a.gradeText,
          graduation_year: a.graduationYear,
        },
        { onConflict: 'user_id' },
      ),
    SAVE_FAILED,
  )
}

export async function saveEnglish(e: StudentEnglish): Promise<void> {
  await run(
    (db) =>
      db.rpc('save_english', {
        p_status: e.status,
        // Old scores are dropped when they no longer apply.
        p_scores:
          e.status === 'taken'
            ? e.scores.map((s) => ({
                test: s.test,
                overall: s.overall,
                lowest_component: s.lowestComponent,
                taken_on: s.takenOn,
              }))
            : [],
      }),
    SAVE_FAILED,
  )
}

export async function saveBudget(b: StudentBudget, userId: string): Promise<void> {
  await run(
    (db) =>
      db.from('student_preferences').upsert(
        {
          user_id: userId,
          nationality_iso2: b.nationality,
          budget_currency: b.currency,
          max_tuition_per_year: b.maxTuitionPerYear,
          max_total_per_year: b.maxTotalPerYear,
          scholarship_need: b.scholarshipNeed,
        },
        { onConflict: 'user_id' },
      ),
    SAVE_FAILED,
  )
}

export async function completeOnboarding(userId: string): Promise<void> {
  await run(
    (db) =>
      db
        .from('student_preferences')
        .upsert(
          { user_id: userId, onboarding_completed_at: new Date().toISOString() },
          { onConflict: 'user_id' },
        ),
    SAVE_FAILED,
  )
}
