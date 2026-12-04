import type { GradingScale, QualificationLevel, StudentProfile } from '@/features/student/types'
import type {
  BillingPeriod,
  CountryRef,
  FundingType,
  InstitutionType,
  LanguageTest,
  LivingCostCategory,
  StudentCategory,
  Verification,
} from '@/types/catalog'

/** What the student told us. The same shape as the saved profile, saved or not. */
export type MatchCriteria = Pick<StudentProfile, 'goals' | 'academic' | 'english' | 'budget'>

export interface CandidateFee {
  category: StudentCategory
  /** Per year, or null when the fee cannot be honestly annualised (per credit). */
  annual: number | null
  currency: string
  period: BillingPeriod
  year: string
}

export interface CandidateRequirement {
  description: string
  /** Level the applicant must have completed. */
  level: QualificationLevel | null
  scale: GradingScale | null
  minGrade: number | null
  minClass: string | null
}

export interface CandidateLanguage {
  test: LanguageTest
  overall: number | null
  component: number | null
}

export interface CandidateIntake {
  month: number
  year: string
  deadline: string | null
  appliesTo: StudentCategory | null
}

export interface CandidateLivingCost {
  category: LivingCostCategory
  min: number
  max: number
  currency: string
  year: number
  city: boolean
}

export interface CandidateScholarship {
  slug: string
  name: string
  funding: FundingType
  coversTuition: boolean | null
  deadline: string | null
  /** The student's nationality is known to be accepted. */
  nationalityKnown: boolean
}

/** A published programme with every fact the rules look at. */
export interface Candidate {
  id: string
  slug: string
  title: string
  durationMonths: number | null
  teachingLanguages: string[]
  subjectId: string | null
  subjectName: string | null
  university: { slug: string; name: string; institutionType: InstitutionType }
  cityName: string | null
  country: CountryRef & { id: string; region: string }
  tuition: CandidateFee[]
  living: CandidateLivingCost[]
  intakes: CandidateIntake[]
  requirements: CandidateRequirement[]
  languages: CandidateLanguage[]
  scholarships: CandidateScholarship[]
  verification: Verification
}

// Eligibility --------------------------------------------------------------------------

export type EligibilityStatus =
  'meets' | 'potentially_meets' | 'insufficient_information' | 'does_not_meet'

/**
 * pass: your answer meets what is on record. fail: it does not.
 * todo: you still have to do something (take a test).
 * unknown: something is missing, on your side or on ours.
 */
export interface EligibilityCheck {
  key: 'qualification' | 'grade' | 'english' | 'other'
  label: string
  outcome: 'pass' | 'fail' | 'todo' | 'unknown'
  text: string
  /** A failed check that is only just below the minimum. */
  near?: boolean
}

export interface Eligibility {
  status: EligibilityStatus
  checks: EligibilityCheck[]
  /** Every failed check is only just below its minimum. */
  nearMiss: boolean
}

// Money --------------------------------------------------------------------------------

export interface Rates {
  /** Units per euro. */
  perEuro: Readonly<Record<string, number>>
  /** Oldest rate date in use. */
  date: string | null
}

export interface FinancialFit {
  currency: string | null
  /** Yearly tuition in the student's currency (or the fee's own when no rate exists). */
  tuition: { amount: number; currency: string; converted: boolean } | null
  /** Yearly living costs, when housing and food are both on record. */
  living: { min: number; max: number; currency: string } | null
  /** 0 to 1, or null when the cost is unknown. */
  points: number | null
  /** False when the student gave no budget, so there is nothing to compare. */
  asked: boolean
  withinBudget: boolean
  /** Uses at most 80% of the budget. */
  comfortable: boolean
  text: string
  concerns: string[]
  missing: string[]
}

// Score --------------------------------------------------------------------------------

export type WeightKey = 'academic' | 'financial' | 'programme' | 'country' | 'other'
export type MatchWeights = Record<WeightKey, number>

export interface ScorePart {
  key: WeightKey
  label: string
  weight: number
  /** 0 to 1. Unknown facts count half. Null when the student gave no preference. */
  points: number | null
  unknown: boolean
  text: string
}

export type MatchCategory = 'strong' | 'budget' | 'scholarship' | 'reach' | 'alternative'

export interface MatchResult {
  candidate: Candidate
  /** Percent, or null when there is no preference to compare with. */
  score: number | null
  parts: ScorePart[]
  eligibility: Eligibility
  finance: FinancialFit
  /** Null when a published requirement clearly rules it out. */
  category: MatchCategory | null
  nextDeadline: string | null
  strengths: string[]
  concerns: string[]
  missing: string[]
}

export interface MatchContext {
  weights: MatchWeights
  rates: Rates
  /** Subject id to its broad area's id (null for broad areas). */
  subjectParents: ReadonlyMap<string, string | null>
  /** Country id to region, for "nearby" countries. */
  countryRegions: ReadonlyMap<string, string>
  today: Date
}
