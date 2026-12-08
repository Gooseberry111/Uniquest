import type { Candidate, CandidateFee, CandidateLivingCost } from '@/features/matching/types'
import type {
  CountryRef,
  DegreeLevelCode,
  InstitutionType,
  StudentCategory,
  StudyMode,
  Verification,
} from '@/types/catalog'

/** Records as comparison and the cost calculator use them. */

export interface FeeFact extends CandidateFee {
  /** As published, for the published billing period. */
  amount: number
  verification: Verification
}

export interface LivingFact extends CandidateLivingCost {
  notes: string | null
  verifiedAt: string | null
  source: { name: string; url: string } | null
}

export interface ProgrammeFacts extends Omit<Candidate, 'tuition' | 'living'> {
  studyMode: StudyMode
  officialUrl: string | null
  degreeLevel: { id: string; code: DegreeLevelCode; name: string }
  tuition: FeeFact[]
  living: LivingFact[]
  applicationFees: { amount: number; currency: string; appliesTo: StudentCategory | null }[]
}

export interface UniversityFacts {
  id: string
  slug: string
  name: string
  institutionType: InstitutionType | null
  websiteUrl: string | null
  logoUrl: string | null
  coverImageUrl: string | null
  foundedYear: number | null
  acceptsInternational: boolean | null
  cityName: string | null
  country: CountryRef
  programmeCount: number
  degreeLevels: DegreeLevelCode[]
  subjects: string[]
  languages: string[]
  intakeMonths: number[]
  /** Yearly tuition for international students. */
  tuitionEur: { min: number; max: number } | null
  scholarshipCount: number
  living: LivingFact[]
  verification: Verification
}
