import type {
  BillingPeriod,
  DegreeLevelCode,
  FundingType,
  InstitutionType,
  LanguageTest,
  LivingCostCategory,
  ProviderType,
  ResourceKind,
  StudentCategory,
  StudyMode,
} from '@/types/catalog'

/**
 * Product configuration for the launch. These lists mirror the reference data
 * seeded in supabase/migrations/20261130120200_reference_data.sql. The
 * database stays the source of truth for counts and records.
 */

export interface LaunchCountry {
  slug: string
  iso2: string
  name: string
  /** Flag colours, used for artwork when no photograph is available. */
  colors: readonly [string, string, string?]
}

export const LAUNCH_COUNTRIES: readonly LaunchCountry[] = [
  { slug: 'united-kingdom', iso2: 'GB', name: 'United Kingdom', colors: ['#012169', '#C8102E'] },
  { slug: 'germany', iso2: 'DE', name: 'Germany', colors: ['#1f1f1f', '#DD0000', '#FFCE00'] },
  { slug: 'france', iso2: 'FR', name: 'France', colors: ['#002395', '#ED2939'] },
  { slug: 'netherlands', iso2: 'NL', name: 'Netherlands', colors: ['#AE1C28', '#21468B'] },
  { slug: 'ireland', iso2: 'IE', name: 'Ireland', colors: ['#169B62', '#FF883E'] },
  { slug: 'italy', iso2: 'IT', name: 'Italy', colors: ['#009246', '#CE2B37'] },
  { slug: 'spain', iso2: 'ES', name: 'Spain', colors: ['#AA151B', '#F1BF00'] },
  { slug: 'sweden', iso2: 'SE', name: 'Sweden', colors: ['#006AA7', '#FECC00'] },
  { slug: 'finland', iso2: 'FI', name: 'Finland', colors: ['#002F6C', '#5B8FD1'] },
  { slug: 'denmark', iso2: 'DK', name: 'Denmark', colors: ['#C8102E', '#E8707F'] },
  { slug: 'norway', iso2: 'NO', name: 'Norway', colors: ['#BA0C2F', '#00205B'] },
  { slug: 'poland', iso2: 'PL', name: 'Poland', colors: ['#DC143C', '#E9A3B1'] },
  { slug: 'portugal', iso2: 'PT', name: 'Portugal', colors: ['#006600', '#FF0000'] },
  { slug: 'belgium', iso2: 'BE', name: 'Belgium', colors: ['#1f1f1f', '#FDDA24', '#EF3340'] },
  { slug: 'austria', iso2: 'AT', name: 'Austria', colors: ['#ED2939', '#F7A3AB'] },
]

export const LAUNCH_COUNTRY_BY_SLUG: ReadonlyMap<string, LaunchCountry> = new Map(
  LAUNCH_COUNTRIES.map((c) => [c.slug, c]),
)

/** Shown in the homepage "Popular Destinations" row. */
export const FEATURED_DESTINATION_SLUGS = [
  'united-kingdom',
  'germany',
  'france',
  'netherlands',
  'ireland',
] as const

export const DEGREE_LEVELS: readonly { code: DegreeLevelCode; name: string }[] = [
  { code: 'bachelor', name: 'Bachelor’s' },
  { code: 'master', name: 'Master’s' },
  { code: 'phd', name: 'PhD' },
]

export const INSTITUTION_TYPES: readonly { value: InstitutionType; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
]

export const TEACHING_LANGUAGES = [
  'English',
  'German',
  'French',
  'Dutch',
  'Italian',
  'Spanish',
  'Swedish',
  'Finnish',
  'Danish',
  'Norwegian',
  'Polish',
  'Portuguese',
] as const

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/** Annual international tuition bands, in EUR. */
export const TUITION_BANDS: readonly { id: string; label: string; min?: number; max?: number }[] = [
  { id: 'free', label: 'No tuition', max: 0 },
  { id: 'under-5k', label: 'Up to €5,000', max: 5000 },
  { id: '5k-15k', label: '€5,000 to €15,000', min: 5000, max: 15000 },
  { id: '15k-30k', label: '€15,000 to €30,000', min: 15000, max: 30000 },
  { id: 'over-30k', label: 'Over €30,000', min: 30000 },
]

export const DURATION_OPTIONS: readonly { months: number; label: string }[] = [
  { months: 12, label: 'Up to 1 year' },
  { months: 24, label: 'Up to 2 years' },
  { months: 36, label: 'Up to 3 years' },
  { months: 48, label: 'Up to 4 years' },
]

export const FUNDING_TYPES: readonly { value: FundingType; label: string }[] = [
  { value: 'full', label: 'Fully funded' },
  { value: 'partial', label: 'Partial funding' },
]

export const PROVIDER_TYPES: readonly { value: ProviderType; label: string }[] = [
  { value: 'government', label: 'Government' },
  { value: 'university', label: 'University' },
  { value: 'foundation', label: 'Foundation' },
  { value: 'organisation', label: 'Organisation' },
]

export const INSTITUTION_TYPE_LABEL: Record<InstitutionType, string> = {
  public: 'Public',
  private: 'Private',
}

export const STUDENT_CATEGORY_LABEL: Record<StudentCategory, string> = {
  international: 'International',
  eu_eea: 'EU / EEA',
  domestic: 'Domestic',
}

export const BILLING_PERIOD_LABEL: Record<BillingPeriod, string> = {
  per_year: 'per year',
  per_semester: 'per semester',
  total_programme: 'whole programme',
  per_credit: 'per credit',
}

export const STUDY_MODE_LABEL: Record<StudyMode, string> = {
  full_time: 'Full time',
  part_time: 'Part time',
  online: 'Online',
  blended: 'Blended',
}

export const PROVIDER_TYPE_LABEL: Record<ProviderType, string> = {
  government: 'Government',
  university: 'University',
  foundation: 'Foundation',
  organisation: 'Organisation',
}

export const LANGUAGE_TEST_LABEL: Record<LanguageTest, string> = {
  ielts: 'IELTS Academic',
  toefl_ibt: 'TOEFL iBT',
  pte_academic: 'PTE Academic',
  cambridge_c1_advanced: 'Cambridge C1 Advanced',
  duolingo: 'Duolingo English Test',
  other: 'Other test',
}

export const LIVING_COST_LABEL: Record<LivingCostCategory, string> = {
  accommodation: 'Accommodation',
  food: 'Food & groceries',
  transport: 'Transport',
  health_insurance: 'Health insurance',
  personal: 'Personal expenses',
  other: 'Other',
}

export const RESOURCE_KIND_LABEL: Record<ResourceKind, string> = {
  student_visa: 'Student visa',
  immigration: 'Immigration',
  work_during_studies: 'Working while studying',
  post_study: 'After graduation',
  education_portal: 'Official study portal',
  other: 'Other official resources',
}

/** Subjects highlighted on the homepage and programme discovery page. */
export const POPULAR_SUBJECTS: readonly { slug: string; name: string }[] = [
  { slug: 'computer-science', name: 'Computer Science' },
  { slug: 'software-engineering', name: 'Software Engineering' },
  { slug: 'data-science', name: 'Data Science' },
  { slug: 'artificial-intelligence', name: 'Artificial Intelligence' },
  { slug: 'cybersecurity', name: 'Cybersecurity' },
  { slug: 'business-administration', name: 'Business Administration' },
  { slug: 'finance', name: 'Finance' },
  { slug: 'medicine', name: 'Medicine' },
  { slug: 'law', name: 'Law' },
  { slug: 'engineering', name: 'Engineering' },
  { slug: 'architecture', name: 'Architecture' },
  { slug: 'public-health', name: 'Public Health' },
]

/** Records verified longer ago than this are flagged as "verification due". */
export const VERIFICATION_MAX_AGE_DAYS = 365
