import type { InstitutionType, LanguageTest } from '@/types/catalog'

export type QualificationLevel = 'secondary' | 'diploma' | 'bachelor' | 'master' | 'other'
export type GradingScale =
  | 'gpa_4'
  | 'gpa_5'
  | 'cgpa_10'
  | 'percentage'
  | 'uk_honours'
  | 'german'
  | 'french_20'
  | 'ib_45'
  | 'other'
export type EnglishStatus =
  'first_language' | 'studied_in_english' | 'taken' | 'planned' | 'not_yet'
export type ScholarshipNeed = 'required' | 'preferred' | 'not_needed'

export interface LanguageScore {
  test: LanguageTest
  overall: number
  lowestComponent: number | null
  takenOn: string | null
}

export interface StudentGoals {
  degreeLevelId: string | null
  countryIds: string[]
  subjectIds: string[]
  intakeMonth: number | null
  intakeYear: number | null
  maxDurationMonths: number | null
  institutionType: InstitutionType | null
}

export interface AcademicRecord {
  qualificationLevel: QualificationLevel
  fieldOfStudy: string | null
  gradingScale: GradingScale | null
  gradeValue: number | null
  gradeText: string | null
  graduationYear: number | null
}

export interface StudentEnglish {
  status: EnglishStatus | null
  scores: LanguageScore[]
}

export interface StudentBudget {
  nationality: string | null
  currency: string | null
  maxTuitionPerYear: number | null
  maxTotalPerYear: number | null
  scholarshipNeed: ScholarshipNeed | null
}

/** Everything a student has told us. Private to that student. */
export interface StudentProfile {
  goals: StudentGoals
  academic: AcademicRecord | null
  english: StudentEnglish
  budget: StudentBudget
  onboardingCompletedAt: string | null
}
