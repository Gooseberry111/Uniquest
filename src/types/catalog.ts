/**
 * Domain types for the public catalogue. They mirror the database schema in
 * supabase/migrations and are what UI components consume (camelCase).
 */

export type VerificationStatus =
  'draft' | 'submitted' | 'under_review' | 'verified' | 'rejected' | 'needs_updating' | 'archived'

export type InstitutionType = 'public' | 'private'
export type StudentCategory = 'domestic' | 'eu_eea' | 'international'
export type BillingPeriod = 'per_year' | 'per_semester' | 'total_programme' | 'per_credit'
export type StudyMode = 'full_time' | 'part_time' | 'online' | 'blended'
export type FundingType = 'full' | 'partial'
export type ProviderType = 'government' | 'university' | 'foundation' | 'organisation'
export type DegreeLevelCode = 'bachelor' | 'master' | 'phd'
export type ResourceKind =
  | 'student_visa'
  | 'immigration'
  | 'work_during_studies'
  | 'post_study'
  | 'education_portal'
  | 'other'
export type LanguageTest =
  'ielts' | 'toefl_ibt' | 'pte_academic' | 'cambridge_c1_advanced' | 'duolingo' | 'other'
export type LivingCostCategory =
  'accommodation' | 'food' | 'transport' | 'health_insurance' | 'personal' | 'other' | 'total'

export interface Verification {
  status: VerificationStatus
  lastVerifiedAt: string | null
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface Source {
  name: string
  url: string
}

export interface CountryRef {
  slug: string
  name: string
  iso2: string
}

// Summaries (search results) -------------------------------------------------

export interface UniversitySummary {
  id: string
  slug: string
  name: string
  shortName: string | null
  institutionType: InstitutionType | null
  logoUrl: string | null
  coverImageUrl: string | null
  country: CountryRef
  cityName: string | null
  programmeCount: number
  degreeLevels: DegreeLevelCode[]
  /** International tuition, annualised and converted to EUR. Null when not comparable. */
  minAnnualTuitionEur: number | null
  hasScholarships: boolean
  verification: Verification
}

export interface TuitionSnapshot {
  amount: number
  currency: string
  billingPeriod: BillingPeriod
  academicYear: string
  annualEur: number | null
}

export interface ProgrammeSummary {
  id: string
  slug: string
  title: string
  university: { slug: string; name: string }
  country: CountryRef
  cityName: string | null
  degreeLevel: { code: DegreeLevelCode; name: string }
  subjectName: string | null
  durationMonths: number | null
  studyMode: StudyMode
  teachingLanguages: string[]
  /** Latest verified international tuition, in its original currency. */
  tuition: TuitionSnapshot | null
  intakeMonths: number[]
  nextDeadline: string | null
  hasScholarships: boolean
  verification: Verification
}

export interface ScholarshipSummary {
  id: string
  slug: string
  name: string
  providerName: string
  providerType: ProviderType
  fundingType: FundingType
  amount: number | null
  currency: string | null
  amountPeriod: string | null
  coversTuition: boolean | null
  applicationDeadline: string | null
  university: { slug: string; name: string } | null
  country: CountryRef | null
  degreeLevels: DegreeLevelCode[]
  openToAllNationalities: boolean
  verification: Verification
}

export interface CountrySummary {
  id: string
  slug: string
  iso2: string
  name: string
  region: string
  currencyCode: string
  officialLanguages: string[]
  summary: string | null
  imageCredit: string | null
  universityCount: number
  programmeCount: number
  scholarshipCount: number
}

export interface PlatformStats {
  countries: number
  universities: number
  programmes: number
  scholarships: number
}

export interface CountryTuitionOverview {
  country: CountryRef
  sampleSize: number
  minAnnualTuitionEur: number
  medianAnnualTuitionEur: number
}

// Details ----------------------------------------------------------------------

export interface UniversityDetail {
  id: string
  slug: string
  name: string
  shortName: string | null
  institutionType: InstitutionType | null
  websiteUrl: string | null
  logoUrl: string | null
  coverImageUrl: string | null
  description: string | null
  campusInfo: string | null
  internationalInfo: string | null
  studentServices: string | null
  foundedYear: number | null
  acceptsInternational: boolean | null
  country: CountryRef
  city: { slug: string; name: string } | null
  source: Source | null
  verification: Verification
}

export interface TuitionFee {
  id: string
  studentCategory: StudentCategory
  amount: number
  currency: string
  billingPeriod: BillingPeriod
  academicYear: string
  notes: string | null
  verification: Verification
}

export interface UniversityProgrammeFees {
  programmeSlug: string
  programmeTitle: string
  degreeLevelName: string
  fees: TuitionFee[]
}

export interface ProgrammeIntake {
  id: string
  intakeMonth: number
  academicYear: string
  applicationsOpen: string | null
  applicationDeadline: string | null
  appliesTo: StudentCategory | null
  notes: string | null
}

export interface AdmissionRequirement {
  id: string
  description: string
  requiredQualification: string | null
  /** Published minimum grade with its scale, ready to show. */
  minimum: string | null
}

export interface LanguageRequirement {
  id: string
  test: LanguageTest
  minOverall: number | null
  minComponent: number | null
  notes: string | null
}

export interface ApplicationFee {
  id: string
  amount: number
  currency: string
  appliesTo: StudentCategory | null
  notes: string | null
}

export interface ProgrammeDetail {
  id: string
  slug: string
  title: string
  awardTitle: string | null
  description: string | null
  durationMonths: number | null
  ectsCredits: number | null
  studyMode: StudyMode
  teachingLanguages: string[]
  officialUrl: string | null
  applicationUrl: string | null
  degreeLevel: { code: DegreeLevelCode; name: string }
  subject: { slug: string; name: string } | null
  university: {
    slug: string
    name: string
    websiteUrl: string | null
    institutionType: InstitutionType | null
    country: CountryRef
    cityName: string | null
  }
  tuitionFees: TuitionFee[]
  intakes: ProgrammeIntake[]
  admissionRequirements: AdmissionRequirement[]
  languageRequirements: LanguageRequirement[]
  requiredDocuments: { id: string; name: string; notes: string | null }[]
  applicationFees: ApplicationFee[]
  source: Source | null
  verification: Verification
}

export interface ScholarshipDetail {
  id: string
  slug: string
  name: string
  providerName: string
  providerType: ProviderType
  description: string | null
  fundingType: FundingType
  amount: number | null
  currency: string | null
  amountPeriod: string | null
  coversTuition: boolean | null
  livingAllowance: string | null
  otherBenefits: string | null
  academicRequirements: string | null
  requiredDocuments: string | null
  openToAllNationalities: boolean
  eligibleNationalities: string[]
  applicationDeadline: string | null
  deadlineNotes: string | null
  officialUrl: string
  university: { slug: string; name: string } | null
  country: CountryRef | null
  degreeLevels: { code: DegreeLevelCode; name: string }[]
  subjects: { slug: string; name: string }[]
  programmes: { slug: string; title: string }[]
  source: Source | null
  verification: Verification
}

export interface CountryResource {
  id: string
  kind: ResourceKind
  title: string
  url: string
  description: string | null
  lastCheckedAt: string
}

export interface LivingCost {
  id: string
  category: LivingCostCategory
  cityName: string | null
  monthlyMin: number
  monthlyMax: number
  currency: string
  referenceYear: number
  notes: string | null
  lastVerifiedAt: string
  source: Source | null
}

export interface CountryDetail {
  id: string
  slug: string
  iso2: string
  name: string
  region: string
  currencyCode: string
  officialLanguages: string[]
  summary: string | null
  overview: string | null
  imageCredit: string | null
  resources: CountryResource[]
  livingCosts: LivingCost[]
}

export interface SubjectCategory {
  id: string
  slug: string
  name: string
  parentId: string | null
}

export interface CityOption {
  slug: string
  name: string
  countrySlug: string
}
