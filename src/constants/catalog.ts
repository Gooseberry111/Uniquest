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
 * seeded in supabase/migrations (20261130120200 and 20261130120300). The
 * database stays the source of truth for counts and records.
 */

/** Regions in alphabetical order: Uniquest treats every region equally. */
export const REGIONS = [
  'Africa',
  'Asia',
  'Europe',
  'Middle East',
  'North America',
  'Oceania',
] as const
export type Region = (typeof REGIONS)[number]

/** URL-safe identifier for a region ("Middle East" → "middle-east"). */
export function regionSlug(region: Region): string {
  return region.toLowerCase().replace(/\s+/g, '-')
}

export const REGION_OPTIONS: readonly { slug: string; name: Region }[] = REGIONS.map((name) => ({
  slug: regionSlug(name),
  name,
}))

export interface LaunchCountry {
  slug: string
  iso2: string
  name: string
  region: Region
  /** Flag colours, used for artwork when no photograph is available. */
  colors: readonly [string, string, string?]
}

const COUNTRIES: readonly LaunchCountry[] = [
  // Africa
  {
    slug: 'ghana',
    iso2: 'GH',
    name: 'Ghana',
    region: 'Africa',
    colors: ['#CE1126', '#FCD116', '#006B3F'],
  },
  {
    slug: 'kenya',
    iso2: 'KE',
    name: 'Kenya',
    region: 'Africa',
    colors: ['#1f1f1f', '#BB0000', '#006600'],
  },
  {
    slug: 'nigeria',
    iso2: 'NG',
    name: 'Nigeria',
    region: 'Africa',
    colors: ['#008751', '#7FC3A0'],
  },
  {
    slug: 'south-africa',
    iso2: 'ZA',
    name: 'South Africa',
    region: 'Africa',
    colors: ['#007749', '#DE3831', '#FFB81C'],
  },
  // Asia
  { slug: 'china', iso2: 'CN', name: 'China', region: 'Asia', colors: ['#EE1C25', '#FFDE00'] },
  {
    slug: 'hong-kong',
    iso2: 'HK',
    name: 'Hong Kong',
    region: 'Asia',
    colors: ['#DE2910', '#F19A8F'],
  },
  { slug: 'japan', iso2: 'JP', name: 'Japan', region: 'Asia', colors: ['#BC002D', '#F3B6C3'] },
  {
    slug: 'malaysia',
    iso2: 'MY',
    name: 'Malaysia',
    region: 'Asia',
    colors: ['#010066', '#CC0001', '#FFCC00'],
  },
  {
    slug: 'singapore',
    iso2: 'SG',
    name: 'Singapore',
    region: 'Asia',
    colors: ['#EF3340', '#F6A4AB'],
  },
  {
    slug: 'south-korea',
    iso2: 'KR',
    name: 'South Korea',
    region: 'Asia',
    colors: ['#003478', '#C60C30'],
  },
  // Europe
  {
    slug: 'austria',
    iso2: 'AT',
    name: 'Austria',
    region: 'Europe',
    colors: ['#ED2939', '#F7A3AB'],
  },
  {
    slug: 'belgium',
    iso2: 'BE',
    name: 'Belgium',
    region: 'Europe',
    colors: ['#1f1f1f', '#FDDA24', '#EF3340'],
  },
  {
    slug: 'denmark',
    iso2: 'DK',
    name: 'Denmark',
    region: 'Europe',
    colors: ['#C8102E', '#E8707F'],
  },
  {
    slug: 'finland',
    iso2: 'FI',
    name: 'Finland',
    region: 'Europe',
    colors: ['#002F6C', '#5B8FD1'],
  },
  { slug: 'france', iso2: 'FR', name: 'France', region: 'Europe', colors: ['#002395', '#ED2939'] },
  {
    slug: 'germany',
    iso2: 'DE',
    name: 'Germany',
    region: 'Europe',
    colors: ['#1f1f1f', '#DD0000', '#FFCE00'],
  },
  {
    slug: 'ireland',
    iso2: 'IE',
    name: 'Ireland',
    region: 'Europe',
    colors: ['#169B62', '#FF883E'],
  },
  { slug: 'italy', iso2: 'IT', name: 'Italy', region: 'Europe', colors: ['#009246', '#CE2B37'] },
  {
    slug: 'netherlands',
    iso2: 'NL',
    name: 'Netherlands',
    region: 'Europe',
    colors: ['#AE1C28', '#21468B'],
  },
  { slug: 'norway', iso2: 'NO', name: 'Norway', region: 'Europe', colors: ['#BA0C2F', '#00205B'] },
  { slug: 'poland', iso2: 'PL', name: 'Poland', region: 'Europe', colors: ['#DC143C', '#E9A3B1'] },
  {
    slug: 'portugal',
    iso2: 'PT',
    name: 'Portugal',
    region: 'Europe',
    colors: ['#006600', '#FF0000'],
  },
  { slug: 'spain', iso2: 'ES', name: 'Spain', region: 'Europe', colors: ['#AA151B', '#F1BF00'] },
  { slug: 'sweden', iso2: 'SE', name: 'Sweden', region: 'Europe', colors: ['#006AA7', '#FECC00'] },
  {
    slug: 'united-kingdom',
    iso2: 'GB',
    name: 'United Kingdom',
    region: 'Europe',
    colors: ['#012169', '#C8102E'],
  },
  // Middle East
  {
    slug: 'qatar',
    iso2: 'QA',
    name: 'Qatar',
    region: 'Middle East',
    colors: ['#8A1538', '#D4A5B5'],
  },
  {
    slug: 'united-arab-emirates',
    iso2: 'AE',
    name: 'United Arab Emirates',
    region: 'Middle East',
    colors: ['#00732F', '#FF0000', '#1f1f1f'],
  },
  // North America
  {
    slug: 'canada',
    iso2: 'CA',
    name: 'Canada',
    region: 'North America',
    colors: ['#D80621', '#F4A3AC'],
  },
  {
    slug: 'united-states',
    iso2: 'US',
    name: 'United States',
    region: 'North America',
    colors: ['#3C3B6E', '#B22234'],
  },
  // Oceania
  {
    slug: 'australia',
    iso2: 'AU',
    name: 'Australia',
    region: 'Oceania',
    colors: ['#012169', '#E4002B'],
  },
  {
    slug: 'new-zealand',
    iso2: 'NZ',
    name: 'New Zealand',
    region: 'Oceania',
    colors: ['#012169', '#C8102E'],
  },
]

/** Every launch destination, alphabetical by name. */
export const LAUNCH_COUNTRIES: readonly LaunchCountry[] = [...COUNTRIES].sort((a, b) =>
  a.name.localeCompare(b.name),
)

export const LAUNCH_COUNTRY_BY_SLUG: ReadonlyMap<string, LaunchCountry> = new Map(
  LAUNCH_COUNTRIES.map((c) => [c.slug, c]),
)

/** Launch destinations grouped by region (regions and countries alphabetical). */
export const COUNTRIES_BY_REGION: readonly { region: Region; countries: LaunchCountry[] }[] =
  REGIONS.map((region) => ({
    region,
    countries: LAUNCH_COUNTRIES.filter((c) => c.region === region),
  }))

/** Shown in the homepage "Popular Destinations" row: one spread across regions. */
export const FEATURED_DESTINATION_SLUGS = [
  'united-states',
  'united-kingdom',
  'canada',
  'australia',
  'germany',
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

/** Public or private, or a plain note when the official register does not say. */
export function institutionTypeLabel(type: InstitutionType | null): string {
  return type ? INSTITUTION_TYPE_LABEL[type] : 'Type not on record'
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
  total: 'Everything together',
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
