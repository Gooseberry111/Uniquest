import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import {
  PAGE_SIZE,
  pageCount,
  resolveCountries,
  tuitionRange,
  type ProgrammeFilters,
  type ScholarshipFilters,
  type UniversityFilters,
} from '@/features/discovery/filters'
import { describeMinimum } from '@/features/student/grades'
import type { GradingScale } from '@/features/student/types'
import type {
  BillingPeriod,
  CityOption,
  CountryDetail,
  CountrySummary,
  CountryTuitionOverview,
  DegreeLevelCode,
  FundingType,
  InstitutionType,
  Paginated,
  PlatformStats,
  ProgrammeDetail,
  ProgrammeSummary,
  ProviderType,
  ScholarshipDetail,
  ScholarshipSummary,
  Source,
  StudyMode,
  SubjectCategory,
  TuitionFee,
  UniversityDetail,
  UniversityProgrammeFees,
  UniversitySummary,
  VerificationStatus,
} from '@/types/catalog'
import { toCatalogError } from './errors'

/**
 * Read-only access to the public catalogue. Everything goes through the
 * browser Supabase client and is therefore filtered by Row Level Security:
 * only publicly visible (verified) records are ever returned.
 */

type Row = Record<string, unknown>

async function run<T>(
  fn: (db: SupabaseClient) => PromiseLike<{ data: T | null; error: unknown }>,
): Promise<T> {
  let result: { data: T | null; error: unknown }
  try {
    result = await fn(await getSupabase())
  } catch (error) {
    throw toCatalogError(error)
  }
  if (result.error) throw toCatalogError(result.error)
  return result.data as T
}

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))
const str = (v: unknown): string | null => (typeof v === 'string' && v.length ? v : null)
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const one = (v: unknown): Row | null => (Array.isArray(v) ? (v[0] ?? null) : (v as Row | null))
const nullIfEmpty = <T>(values: readonly T[]): T[] | null => (values.length ? [...values] : null)

function verification(row: Row) {
  return {
    status: row.verification_status as VerificationStatus,
    lastVerifiedAt: str(row.last_verified_at),
  }
}

function source(row: Row | null): Source | null {
  return row && str(row.url) ? { name: String(row.name), url: String(row.url) } : null
}

function paginate<T>(rows: Row[], map: (r: Row) => T, page: number): Paginated<T> {
  const total = rows.length ? Number(rows[0]!.total_count) : 0
  return { items: rows.map(map), total, page, pageSize: PAGE_SIZE, pageCount: pageCount(total) }
}

const offset = (page: number) => (page - 1) * PAGE_SIZE

// Mappers -------------------------------------------------------------------------

function mapUniversitySummary(r: Row): UniversitySummary {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    shortName: str(r.short_name),
    institutionType: r.institution_type as InstitutionType | null,
    logoUrl: str(r.logo_url),
    coverImageUrl: str(r.cover_image_url),
    country: {
      slug: String(r.country_slug),
      name: String(r.country_name),
      iso2: String(r.country_iso2),
    },
    cityName: str(r.city_name),
    programmeCount: Number(r.programme_count ?? 0),
    degreeLevels: arr<DegreeLevelCode>(r.degree_levels),
    minAnnualTuitionEur: num(r.min_annual_tuition_eur),
    hasScholarships: Boolean(r.has_scholarships),
    verification: verification(r),
  }
}

function mapProgrammeSummary(r: Row): ProgrammeSummary {
  const amount = num(r.tuition_amount)
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    university: { slug: String(r.university_slug), name: String(r.university_name) },
    country: {
      slug: String(r.country_slug),
      name: String(r.country_name),
      iso2: String(r.country_iso2),
    },
    cityName: str(r.city_name),
    degreeLevel: {
      code: r.degree_level_code as DegreeLevelCode,
      name: String(r.degree_level_name),
    },
    subjectName: str(r.subject_name),
    durationMonths: num(r.duration_months),
    studyMode: r.study_mode as StudyMode,
    teachingLanguages: arr<string>(r.teaching_languages),
    tuition:
      amount === null
        ? null
        : {
            amount,
            currency: String(r.tuition_currency),
            billingPeriod: r.tuition_billing_period as BillingPeriod,
            academicYear: String(r.tuition_academic_year),
            annualEur: num(r.annual_tuition_eur),
          },
    intakeMonths: arr<number>(r.intake_months).map(Number),
    nextDeadline: str(r.next_deadline),
    hasScholarships: Boolean(r.has_scholarships),
    verification: verification(r),
  }
}

function mapScholarshipSummary(r: Row): ScholarshipSummary {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    providerName: String(r.provider_name),
    providerType: r.provider_type as ProviderType,
    fundingType: r.funding_type as FundingType,
    amount: num(r.amount),
    currency: str(r.currency_code),
    amountPeriod: str(r.amount_period),
    coversTuition: (r.covers_tuition as boolean | null) ?? null,
    applicationDeadline: str(r.application_deadline),
    university: r.university_slug
      ? { slug: String(r.university_slug), name: String(r.university_name) }
      : null,
    country: r.country_slug
      ? { slug: String(r.country_slug), name: String(r.country_name), iso2: String(r.country_iso2) }
      : null,
    degreeLevels: arr<DegreeLevelCode>(r.degree_levels),
    openToAllNationalities: Boolean(r.open_to_all_nationalities),
    verification: verification(r),
  }
}

function mapTuitionFee(r: Row): TuitionFee {
  return {
    id: String(r.id),
    studentCategory: r.student_category as TuitionFee['studentCategory'],
    amount: Number(r.amount),
    currency: String(r.currency_code),
    billingPeriod: r.billing_period as BillingPeriod,
    academicYear: String(r.academic_year),
    notes: str(r.notes),
    verification: verification(r),
  }
}

const TUITION_FIELDS =
  'id,student_category,amount,currency_code,billing_period,academic_year,notes,verification_status,last_verified_at'

// Search --------------------------------------------------------------------------

export async function searchUniversities(
  f: UniversityFilters,
  pageSize = PAGE_SIZE,
): Promise<Paginated<UniversitySummary>> {
  const { min, max } = tuitionRange(f.tuition)
  const rows = await run<Row[]>((db) =>
    db.rpc('search_universities', {
      p_query: f.q || null,
      p_countries: nullIfEmpty(resolveCountries(f.countries, f.regions)),
      p_cities: nullIfEmpty(f.cities),
      p_degree_levels: nullIfEmpty(f.levels),
      p_subjects: nullIfEmpty(f.subjects),
      p_institution_types: nullIfEmpty(f.types),
      p_tuition_min: min ?? null,
      p_tuition_max: max ?? null,
      p_languages: nullIfEmpty(f.languages),
      p_has_scholarship: f.scholarship || null,
      p_intake_months: nullIfEmpty(f.intakes),
      p_international_only: f.international || null,
      p_max_duration_months: f.maxDuration ?? null,
      p_sort: f.sort,
      p_limit: pageSize,
      p_offset: offset(f.page),
    }),
  )
  return paginate(rows, mapUniversitySummary, f.page)
}

export interface ProgrammeSearchOptions {
  universities?: string[]
  pageSize?: number
}

export async function searchProgrammes(
  f: ProgrammeFilters,
  options: ProgrammeSearchOptions = {},
): Promise<Paginated<ProgrammeSummary>> {
  const { min, max } = tuitionRange(f.tuition)
  const pageSize = options.pageSize ?? PAGE_SIZE
  const rows = await run<Row[]>((db) =>
    db.rpc('search_programmes', {
      p_query: f.q || null,
      p_countries: nullIfEmpty(resolveCountries(f.countries, f.regions)),
      p_universities: nullIfEmpty(options.universities ?? []),
      p_degree_levels: nullIfEmpty(f.levels),
      p_subjects: nullIfEmpty(f.subjects),
      p_institution_types: nullIfEmpty(f.types),
      p_tuition_min: min ?? null,
      p_tuition_max: max ?? null,
      p_languages: nullIfEmpty(f.languages),
      p_has_scholarship: f.scholarship || null,
      p_intake_months: nullIfEmpty(f.intakes),
      p_max_duration_months: f.maxDuration ?? null,
      p_sort: f.sort,
      p_limit: pageSize,
      p_offset: (f.page - 1) * pageSize,
    }),
  )
  return paginate(rows, mapProgrammeSummary, f.page)
}

export async function searchScholarships(
  f: ScholarshipFilters,
  pageSize = PAGE_SIZE,
): Promise<Paginated<ScholarshipSummary>> {
  const rows = await run<Row[]>((db) =>
    db.rpc('search_scholarships', {
      p_query: f.q || null,
      p_countries: nullIfEmpty(resolveCountries(f.countries, f.regions)),
      p_universities: nullIfEmpty(f.universities),
      p_degree_levels: nullIfEmpty(f.levels),
      p_subjects: nullIfEmpty(f.subjects),
      p_funding_types: nullIfEmpty(f.funding),
      p_provider_types: nullIfEmpty(f.providers),
      p_nationality: f.nationality ?? null,
      p_open_only: f.openOnly || null,
      p_sort: f.sort,
      p_limit: pageSize,
      p_offset: (f.page - 1) * pageSize,
    }),
  )
  return paginate(rows, mapScholarshipSummary, f.page)
}

// Overview ------------------------------------------------------------------------

export async function listCountries(): Promise<CountrySummary[]> {
  const rows = await run<Row[]>((db) => db.rpc('list_countries'))
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    iso2: String(r.iso2),
    name: String(r.name),
    region: String(r.region),
    currencyCode: String(r.currency_code),
    officialLanguages: arr<string>(r.official_languages),
    summary: str(r.summary),
    imageCredit: str(r.image_credit),
    universityCount: Number(r.university_count ?? 0),
    programmeCount: Number(r.programme_count ?? 0),
    scholarshipCount: Number(r.scholarship_count ?? 0),
  }))
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const rows = await run<Row[]>((db) => db.rpc('platform_stats'))
  const r = rows[0] ?? {}
  return {
    countries: Number(r.countries ?? 0),
    universities: Number(r.universities ?? 0),
    programmes: Number(r.programmes ?? 0),
    scholarships: Number(r.scholarships ?? 0),
  }
}

export async function getCountryTuitionOverview(): Promise<CountryTuitionOverview[]> {
  const rows = await run<Row[]>((db) => db.rpc('country_tuition_overview'))
  return rows.map((r) => ({
    country: {
      slug: String(r.country_slug),
      name: String(r.country_name),
      iso2: String(r.country_iso2),
    },
    sampleSize: Number(r.sample_size),
    minAnnualTuitionEur: Number(r.min_annual_tuition_eur),
    medianAnnualTuitionEur: Number(r.median_annual_tuition_eur),
  }))
}

export async function listSubjects(): Promise<SubjectCategory[]> {
  const rows = await run<Row[]>((db) =>
    db.from('subject_categories').select('id,slug,name,parent_id').order('sort_order'),
  )
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    parentId: str(r.parent_id),
  }))
}

export async function listDegreeLevels(): Promise<{ id: string; code: string; name: string }[]> {
  const rows = await run<Row[]>((db) =>
    db.from('degree_levels').select('id,code,name').order('sort_order'),
  )
  return rows.map((r) => ({ id: String(r.id), code: String(r.code), name: String(r.name) }))
}

export async function listCurrencies(): Promise<{ code: string; name: string }[]> {
  const rows = await run<Row[]>((db) => db.from('currencies').select('code,name').order('code'))
  return rows.map((r) => ({ code: String(r.code), name: String(r.name) }))
}

export async function listCities(): Promise<CityOption[]> {
  const rows = await run<Row[]>((db) =>
    db.from('cities').select('slug,name,country:countries(slug)').order('name'),
  )
  return rows.map((r) => ({
    slug: String(r.slug),
    name: String(r.name),
    countrySlug: String(one(r.country)?.slug ?? ''),
  }))
}

// Details -------------------------------------------------------------------------

export async function getUniversity(slug: string): Promise<UniversityDetail | null> {
  const r = await run<Row | null>((db) =>
    db
      .from('universities')
      .select(
        '*, country:countries(slug,name,iso2), city:cities(slug,name), source:data_sources(name,url)',
      )
      .eq('slug', slug)
      .maybeSingle(),
  )
  if (!r) return null
  const country = one(r.country)
  const city = one(r.city)
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    shortName: str(r.short_name),
    institutionType: r.institution_type as InstitutionType | null,
    websiteUrl: str(r.website_url),
    logoUrl: str(r.logo_url),
    coverImageUrl: str(r.cover_image_url),
    description: str(r.description),
    campusInfo: str(r.campus_info),
    internationalInfo: str(r.international_info),
    studentServices: str(r.student_services),
    foundedYear: num(r.founded_year),
    acceptsInternational: (r.accepts_international as boolean | null) ?? null,
    country: {
      slug: String(country?.slug),
      name: String(country?.name),
      iso2: String(country?.iso2),
    },
    city: city ? { slug: String(city.slug), name: String(city.name) } : null,
    source: source(one(r.source)),
    verification: verification(r),
  }
}

export async function getUniversityFees(universityId: string): Promise<UniversityProgrammeFees[]> {
  const rows = await run<Row[]>((db) =>
    db
      .from('programmes')
      .select(
        `slug,title,degree_level:degree_levels(name,sort_order),tuition_fees(${TUITION_FIELDS})`,
      )
      .eq('university_id', universityId)
      .order('title'),
  )
  return rows
    .map((r) => ({
      programmeSlug: String(r.slug),
      programmeTitle: String(r.title),
      degreeLevelName: String(one(r.degree_level)?.name ?? ''),
      fees: arr<Row>(r.tuition_fees)
        .map(mapTuitionFee)
        .sort((a, b) => b.academicYear.localeCompare(a.academicYear)),
    }))
    .filter((p) => p.fees.length > 0)
}

export async function getProgramme(slug: string): Promise<ProgrammeDetail | null> {
  const r = await run<Row | null>((db) =>
    db
      .from('programmes')
      .select(
        [
          '*',
          'degree_level:degree_levels(code,name)',
          'subject:subject_categories(slug,name)',
          'source:data_sources(name,url)',
          'university:universities(slug,name,website_url,institution_type,country:countries(slug,name,iso2),city:cities(name))',
          `tuition_fees(${TUITION_FIELDS})`,
          'programme_intakes(id,intake_month,academic_year,applications_open,application_deadline,applies_to,notes)',
          'admission_requirements(id,description,required_qualification,min_grade,min_class,grade_scale,sort_order)',
          'language_requirements(id,test,min_overall,min_component,notes)',
          'required_documents(id,name,notes,sort_order)',
          'application_fees(id,amount,currency_code,applies_to,notes)',
        ].join(','),
      )
      .eq('slug', slug)
      .maybeSingle(),
  )
  if (!r) return null
  const uni = one(r.university)
  if (!uni) return null
  const uniCountry = one(uni.country)
  const level = one(r.degree_level)
  const subject = one(r.subject)
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    awardTitle: str(r.award_title),
    description: str(r.description),
    durationMonths: num(r.duration_months),
    ectsCredits: num(r.ects_credits),
    studyMode: r.study_mode as StudyMode,
    teachingLanguages: arr<string>(r.teaching_languages),
    officialUrl: str(r.official_url),
    applicationUrl: str(r.application_url),
    degreeLevel: { code: level?.code as DegreeLevelCode, name: String(level?.name ?? '') },
    subject: subject ? { slug: String(subject.slug), name: String(subject.name) } : null,
    university: {
      slug: String(uni.slug),
      name: String(uni.name),
      websiteUrl: str(uni.website_url),
      institutionType: uni.institution_type as InstitutionType | null,
      country: {
        slug: String(uniCountry?.slug),
        name: String(uniCountry?.name),
        iso2: String(uniCountry?.iso2),
      },
      cityName: str(one(uni.city)?.name),
    },
    tuitionFees: arr<Row>(r.tuition_fees)
      .map(mapTuitionFee)
      .sort((a, b) => b.academicYear.localeCompare(a.academicYear)),
    intakes: arr<Row>(r.programme_intakes)
      .map((i) => ({
        id: String(i.id),
        intakeMonth: Number(i.intake_month),
        academicYear: String(i.academic_year),
        applicationsOpen: str(i.applications_open),
        applicationDeadline: str(i.application_deadline),
        appliesTo: (i.applies_to as ProgrammeDetail['intakes'][number]['appliesTo']) ?? null,
        notes: str(i.notes),
      }))
      .sort(
        (a, b) => a.academicYear.localeCompare(b.academicYear) || a.intakeMonth - b.intakeMonth,
      ),
    admissionRequirements: arr<Row>(r.admission_requirements)
      .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
      .map((a) => ({
        id: String(a.id),
        description: String(a.description),
        requiredQualification: str(a.required_qualification),
        minimum: describeMinimum({
          scale: str(a.grade_scale) as GradingScale | null,
          minGrade: num(a.min_grade),
          minClass: str(a.min_class),
        }),
      })),
    languageRequirements: arr<Row>(r.language_requirements).map((l) => ({
      id: String(l.id),
      test: l.test as ProgrammeDetail['languageRequirements'][number]['test'],
      minOverall: num(l.min_overall),
      minComponent: num(l.min_component),
      notes: str(l.notes),
    })),
    requiredDocuments: arr<Row>(r.required_documents)
      .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
      .map((d) => ({ id: String(d.id), name: String(d.name), notes: str(d.notes) })),
    applicationFees: arr<Row>(r.application_fees).map((a) => ({
      id: String(a.id),
      amount: Number(a.amount),
      currency: String(a.currency_code),
      appliesTo: (a.applies_to as ProgrammeDetail['applicationFees'][number]['appliesTo']) ?? null,
      notes: str(a.notes),
    })),
    source: source(one(r.source)),
    verification: verification(r),
  }
}

export async function getScholarship(slug: string): Promise<ScholarshipDetail | null> {
  const r = await run<Row | null>((db) =>
    db
      .from('scholarships')
      .select(
        [
          '*',
          'source:data_sources(name,url)',
          'university:universities(slug,name,country:countries(slug,name,iso2))',
          'country:countries(slug,name,iso2)',
          'scholarship_degree_levels(degree_level:degree_levels(code,name,sort_order))',
          'scholarship_subjects(subject:subject_categories(slug,name))',
          'scholarship_programmes(programme:programmes(slug,title))',
          'scholarship_eligibility(nationality_iso2)',
        ].join(','),
      )
      .eq('slug', slug)
      .maybeSingle(),
  )
  if (!r) return null
  const uni = one(r.university)
  const country = one(r.country) ?? one(uni?.country)
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    providerName: String(r.provider_name),
    providerType: r.provider_type as ProviderType,
    description: str(r.description),
    fundingType: r.funding_type as FundingType,
    amount: num(r.amount),
    currency: str(r.currency_code),
    amountPeriod: str(r.amount_period),
    coversTuition: (r.covers_tuition as boolean | null) ?? null,
    livingAllowance: str(r.living_allowance),
    otherBenefits: str(r.other_benefits),
    academicRequirements: str(r.academic_requirements),
    requiredDocuments: str(r.required_documents),
    openToAllNationalities: Boolean(r.open_to_all_nationalities),
    eligibleNationalities: arr<Row>(r.scholarship_eligibility)
      .map((e) => String(e.nationality_iso2))
      .sort(),
    applicationDeadline: str(r.application_deadline),
    deadlineNotes: str(r.deadline_notes),
    officialUrl: String(r.official_url),
    university: uni ? { slug: String(uni.slug), name: String(uni.name) } : null,
    country: country
      ? { slug: String(country.slug), name: String(country.name), iso2: String(country.iso2) }
      : null,
    degreeLevels: arr<Row>(r.scholarship_degree_levels)
      .map((x) => one(x.degree_level))
      .filter((x): x is Row => Boolean(x))
      .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
      .map((x) => ({ code: x.code as DegreeLevelCode, name: String(x.name) })),
    subjects: arr<Row>(r.scholarship_subjects)
      .map((x) => one(x.subject))
      .filter((x): x is Row => Boolean(x))
      .map((x) => ({ slug: String(x.slug), name: String(x.name) })),
    programmes: arr<Row>(r.scholarship_programmes)
      .map((x) => one(x.programme))
      .filter((x): x is Row => Boolean(x))
      .map((x) => ({ slug: String(x.slug), title: String(x.title) })),
    source: source(one(r.source)),
    verification: verification(r),
  }
}

/** Chosen scholarships as cards. Ones that are no longer published are left out. */
export async function listScholarshipsByIds(ids: readonly string[]): Promise<ScholarshipSummary[]> {
  const rows = await run<Row[]>((db) =>
    db
      .from('scholarships')
      .select(
        '*, university:universities(slug,name,country:countries(slug,name,iso2)), country:countries(slug,name,iso2), scholarship_degree_levels(degree_level:degree_levels(code))',
      )
      .in('id', [...ids]),
  )
  return rows.map((r) => {
    const uni = one(r.university)
    const country = one(r.country) ?? one(uni?.country)
    return mapScholarshipSummary({
      ...r,
      university_slug: uni?.slug,
      university_name: uni?.name,
      country_slug: country?.slug,
      country_name: country?.name,
      country_iso2: country?.iso2,
      degree_levels: arr<Row>(r.scholarship_degree_levels).flatMap(
        (x) => one(x.degree_level)?.code ?? [],
      ),
    })
  })
}

export async function getCountry(slug: string): Promise<CountryDetail | null> {
  const r = await run<Row | null>((db) =>
    db
      .from('countries')
      .select(
        '*, country_resources(id,kind,title,url,description,last_checked_at), living_costs(id,category,monthly_min,monthly_max,currency_code,reference_year,notes,last_verified_at,city:cities(name),source:data_sources(name,url))',
      )
      .eq('slug', slug)
      .maybeSingle(),
  )
  if (!r) return null
  return {
    id: String(r.id),
    slug: String(r.slug),
    iso2: String(r.iso2),
    name: String(r.name),
    region: String(r.region),
    currencyCode: String(r.currency_code),
    officialLanguages: arr<string>(r.official_languages),
    summary: str(r.summary),
    overview: str(r.overview),
    imageCredit: str(r.image_credit),
    resources: arr<Row>(r.country_resources).map((x) => ({
      id: String(x.id),
      kind: x.kind as CountryDetail['resources'][number]['kind'],
      title: String(x.title),
      url: String(x.url),
      description: str(x.description),
      lastCheckedAt: String(x.last_checked_at),
    })),
    livingCosts: arr<Row>(r.living_costs).map((x) => ({
      id: String(x.id),
      category: x.category as CountryDetail['livingCosts'][number]['category'],
      cityName: str(one(x.city)?.name),
      monthlyMin: Number(x.monthly_min),
      monthlyMax: Number(x.monthly_max),
      currency: String(x.currency_code),
      referenceYear: Number(x.reference_year),
      notes: str(x.notes),
      lastVerifiedAt: String(x.last_verified_at),
      source: source(one(x.source)),
    })),
  }
}
