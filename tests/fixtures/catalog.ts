/**
 * TEST FIXTURES ONLY. Fictional records used to exercise UI components.
 * Never imported by application code.
 */
import type {
  CountryDetail,
  Paginated,
  ProgrammeDetail,
  ProgrammeSummary,
  ScholarshipDetail,
  ScholarshipSummary,
  UniversityDetail,
  UniversitySummary,
} from '@/types/catalog'

const verified = { status: 'verified' as const, lastVerifiedAt: new Date().toISOString() }

export function page<T>(items: T[], total = items.length): Paginated<T> {
  return { items, total, page: 1, pageSize: 12, pageCount: Math.max(1, Math.ceil(total / 12)) }
}

export const universitySummary = (over: Partial<UniversitySummary> = {}): UniversitySummary => ({
  id: 'u1',
  slug: 'example-slug',
  name: 'Fixture University',
  shortName: null,
  institutionType: 'public',
  logoUrl: null,
  coverImageUrl: null,
  country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
  cityName: 'Munich',
  programmeCount: 2,
  degreeLevels: ['master'],
  minAnnualTuitionEur: 6000,
  hasScholarships: true,
  verification: verified,
  ...over,
})

export const programmeSummary = (over: Partial<ProgrammeSummary> = {}): ProgrammeSummary => ({
  id: 'p1',
  slug: 'example-slug',
  title: 'MSc Fixture Studies',
  university: { slug: 'example-slug', name: 'Fixture University' },
  country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
  cityName: 'Munich',
  degreeLevel: { code: 'master', name: 'Master’s' },
  subjectName: 'Data Science',
  durationMonths: 24,
  studyMode: 'full_time',
  teachingLanguages: ['English'],
  tuition: {
    amount: 3000,
    currency: 'EUR',
    billingPeriod: 'per_semester',
    academicYear: '2026/27',
    annualEur: 6000,
  },
  intakeMonths: [10],
  nextDeadline: null,
  hasScholarships: false,
  verification: verified,
  ...over,
})

export const scholarshipSummary = (over: Partial<ScholarshipSummary> = {}): ScholarshipSummary => ({
  id: 's1',
  slug: 'example-slug',
  name: 'Fixture Award',
  providerName: 'Fixture Foundation',
  providerType: 'foundation',
  fundingType: 'full',
  amount: null,
  currency: null,
  amountPeriod: null,
  coversTuition: true,
  applicationDeadline: null,
  university: null,
  country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
  degreeLevels: ['master'],
  openToAllNationalities: true,
  verification: verified,
  ...over,
})

export const universityDetail: UniversityDetail = {
  id: 'u1',
  slug: 'example-slug',
  name: 'Fixture University',
  shortName: null,
  institutionType: 'public',
  websiteUrl: 'https://example.org',
  logoUrl: null,
  coverImageUrl: null,
  description: null,
  campusInfo: null,
  internationalInfo: null,
  studentServices: null,
  foundedYear: null,
  acceptsInternational: true,
  country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
  city: { slug: 'munich', name: 'Munich' },
  source: { name: 'Fixture source', url: 'https://example.org' },
  verification: verified,
}

export const programmeDetail: ProgrammeDetail = {
  id: 'p1',
  slug: 'example-slug',
  title: 'MSc Fixture Studies',
  awardTitle: null,
  description: null,
  durationMonths: 24,
  ectsCredits: 120,
  studyMode: 'full_time',
  teachingLanguages: ['English'],
  officialUrl: 'https://example.org/programme',
  applicationUrl: null,
  degreeLevel: { code: 'master', name: 'Master’s' },
  subject: { slug: 'data-science', name: 'Data Science' },
  university: {
    slug: 'example-slug',
    name: 'Fixture University',
    websiteUrl: null,
    institutionType: 'public',
    country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
    cityName: 'Munich',
  },
  tuitionFees: [],
  intakes: [],
  admissionRequirements: [],
  languageRequirements: [
    { id: 'l1', test: 'ielts', minOverall: 6.5, minComponent: 6, notes: null },
  ],
  requiredDocuments: [],
  applicationFees: [],
  source: null,
  verification: verified,
}

export const scholarshipDetail: ScholarshipDetail = {
  id: 's1',
  slug: 'example-slug',
  name: 'Fixture Award',
  providerName: 'Fixture Foundation',
  providerType: 'foundation',
  description: null,
  fundingType: 'partial',
  amount: null,
  currency: null,
  amountPeriod: null,
  coversTuition: null,
  livingAllowance: null,
  otherBenefits: null,
  academicRequirements: null,
  requiredDocuments: null,
  openToAllNationalities: false,
  eligibleNationalities: ['NG', 'GH'],
  applicationDeadline: null,
  deadlineNotes: null,
  officialUrl: 'https://example.org/apply',
  university: null,
  country: { slug: 'germany', name: 'Germany', iso2: 'DE' },
  degreeLevels: [],
  subjects: [],
  programmes: [],
  source: null,
  verification: verified,
}

export const countryDetail: CountryDetail = {
  id: 'c1',
  slug: 'example-slug',
  iso2: 'DE',
  name: 'Germany',
  region: 'Europe',
  currencyCode: 'EUR',
  officialLanguages: ['German'],
  summary: null,
  overview: null,
  imageCredit: null,
  resources: [],
  livingCosts: [],
}
