import type { SupabaseClient } from '@supabase/supabase-js'
import type { Rates } from '@/features/finances/currency'
import type { LivingFact, ProgrammeFacts, UniversityFacts } from '@/features/facts/types'
import type {
  Candidate,
  CandidateFee,
  CandidateIntake,
  CandidateLanguage,
  CandidateRequirement,
  CandidateScholarship,
} from '@/features/matching/types'
import { getSupabase } from '@/lib/supabase'
import type {
  DegreeLevelCode,
  InstitutionType,
  StudentCategory,
  StudyMode,
  VerificationStatus,
} from '@/types/catalog'
import { toCatalogError } from './errors'

/** Published records in the shape matching, comparison and the calculator work with. */

export type Row = Record<string, unknown>

export async function run<T>(
  fn: (db: SupabaseClient) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T> {
  let result: { data: unknown; error: unknown }
  try {
    result = await fn(await getSupabase())
  } catch (error) {
    throw toCatalogError(error)
  }
  if (result.error) throw toCatalogError(result.error)
  return result.data as T
}

/** Run a save. Limits the database explains in words are passed on as they are. */
export async function save<T>(fn: Parameters<typeof run>[0]): Promise<T> {
  try {
    return await run<T>(fn)
  } catch (error) {
    const cause = (error as Error).cause as { code?: string; message?: string } | undefined
    if ((cause?.code === '22023' || cause?.code === 'P0002') && cause.message)
      throw new Error(cause.message, { cause: error })
    throw error
  }
}

export const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
export const str = (v: unknown) => (typeof v === 'string' && v.length ? v : null)
const rows = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : [])
const list = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : [])

const verification = (status: unknown, at: unknown) => ({
  status: status as VerificationStatus,
  lastVerifiedAt: str(at),
})

const mapLiving = (v: unknown): LivingFact[] =>
  rows(v).map((l) => ({
    category: l.category as LivingFact['category'],
    min: Number(l.min),
    max: Number(l.max),
    currency: String(l.currency),
    year: Number(l.year),
    city: Boolean(l.city),
    notes: str(l.notes),
    verifiedAt: str(l.verifiedAt),
    source: str(l.sourceUrl) ? { name: String(l.source), url: String(l.sourceUrl) } : null,
  }))

/** Fields shared by match_candidates() and programme_facts(). */
export function mapCandidate(r: Row): Candidate {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    durationMonths: num(r.duration_months),
    teachingLanguages: list<string>(r.teaching_languages),
    subjectId: str(r.subject_id),
    subjectName: str(r.subject_name),
    university: {
      slug: String(r.university_slug),
      name: String(r.university_name),
      institutionType: r.institution_type as InstitutionType | null,
    },
    cityName: str(r.city_name),
    country: {
      id: String(r.country_id),
      slug: String(r.country_slug),
      name: String(r.country_name),
      iso2: String(r.country_iso2),
      region: String(r.region),
    },
    tuition: rows(r.tuition).map((t) => ({
      category: t.category as CandidateFee['category'],
      annual: num(t.annual),
      currency: String(t.currency),
      period: t.period as CandidateFee['period'],
      year: String(t.year),
    })),
    living: mapLiving(r.living),
    intakes: rows(r.intakes).map((i) => ({
      month: Number(i.month),
      year: String(i.year),
      deadline: str(i.deadline),
      appliesTo: (i.appliesTo as CandidateIntake['appliesTo']) ?? null,
    })),
    requirements: rows(r.requirements).map((q) => ({
      description: String(q.description),
      level: (q.level as CandidateRequirement['level']) ?? null,
      scale: (q.scale as CandidateRequirement['scale']) ?? null,
      minGrade: num(q.minGrade),
      minClass: str(q.minClass),
    })),
    languages: rows(r.languages).map((l) => ({
      test: l.test as CandidateLanguage['test'],
      overall: num(l.overall),
      component: num(l.component),
    })),
    scholarships: rows(r.scholarships).map((s) => ({
      slug: String(s.slug),
      name: String(s.name),
      funding: s.funding as CandidateScholarship['funding'],
      coversTuition: (s.coversTuition as boolean | null) ?? null,
      deadline: str(s.deadline),
      nationalityKnown: Boolean(s.nationalityKnown),
    })),
    verification: verification(r.verification_status, r.last_verified_at),
  }
}

function mapProgramme(r: Row): ProgrammeFacts {
  return {
    ...mapCandidate(r),
    studyMode: r.study_mode as StudyMode,
    officialUrl: str(r.official_url),
    degreeLevel: {
      id: String(r.degree_level_id),
      code: r.degree_level_code as DegreeLevelCode,
      name: String(r.degree_level_name),
    },
    tuition: rows(r.tuition).map((t) => ({
      category: t.category as StudentCategory,
      amount: Number(t.amount),
      annual: num(t.annual),
      currency: String(t.currency),
      period: t.period as CandidateFee['period'],
      year: String(t.year),
      verification: verification(t.status, t.verifiedAt),
    })),
    living: mapLiving(r.living),
    applicationFees: rows(r.application_fees).map((f) => ({
      amount: Number(f.amount),
      currency: String(f.currency),
      appliesTo: (f.appliesTo as StudentCategory | null) ?? null,
    })),
  }
}

/** Keep the order the slugs were given in. Unpublished ones are simply missing. */
const inOrder = <T extends { slug: string }>(items: T[], slugs: readonly string[]) =>
  slugs.flatMap((s) => items.find((i) => i.slug === s) ?? [])

export async function getProgrammeFacts(
  slugs: readonly string[],
  nationality: string | null = null,
): Promise<ProgrammeFacts[]> {
  if (!slugs.length) return []
  const data = await run<Row[]>((db) =>
    db.rpc('programme_facts', { p_slugs: [...slugs], p_nationality: nationality }),
  )
  return inOrder(data.map(mapProgramme), slugs)
}

export async function getUniversityFacts(slugs: readonly string[]): Promise<UniversityFacts[]> {
  if (!slugs.length) return []
  const [data, images] = await Promise.all([
    run<Row[]>((db) => db.rpc('university_facts', { p_slugs: [...slugs] })),
    run<Row[]>((db) =>
      db
        .from('universities')
        .select('id,logo_url,cover_image_url')
        .in('slug', [...slugs]),
    ),
  ])
  return inOrder(
    data.map((r): UniversityFacts => {
      const min = num(r.min_annual_tuition_eur)
      const max = num(r.max_annual_tuition_eur)
      return {
        id: String(r.id),
        slug: String(r.slug),
        name: String(r.name),
        institutionType: r.institution_type as InstitutionType | null,
        websiteUrl: str(r.website_url),
        logoUrl: str(images.find((i) => i.id === r.id)?.logo_url),
        coverImageUrl: str(images.find((i) => i.id === r.id)?.cover_image_url),
        foundedYear: num(r.founded_year),
        acceptsInternational: (r.accepts_international as boolean | null) ?? null,
        cityName: str(r.city_name),
        country: {
          slug: String(r.country_slug),
          name: String(r.country_name),
          iso2: String(r.country_iso2),
        },
        programmeCount: Number(r.programme_count ?? 0),
        degreeLevels: list<DegreeLevelCode>(r.degree_levels),
        subjects: list<string>(r.subjects),
        languages: list<string>(r.languages),
        intakeMonths: list<number>(r.intake_months).map(Number),
        tuitionEur: min === null || max === null ? null : { min, max },
        scholarshipCount: Number(r.scholarship_count ?? 0),
        living: mapLiving(r.living),
        verification: verification(r.verification_status, r.last_verified_at),
      }
    }),
    slugs,
  )
}

/** Country-wide living costs. City figures come with a programme or university. */
export async function getLivingCosts(countryId: string): Promise<LivingFact[]> {
  return mapLiving(await run((db) => db.rpc('living_costs_for', { p_country: countryId })))
}

export async function getRates(): Promise<Rates> {
  const data = await run<Row[]>((db) =>
    db.from('latest_exchange_rates').select('currency,rate,rate_date,source'),
  )
  return {
    perEuro: Object.fromEntries(data.map((r) => [String(r.currency), Number(r.rate)])),
    date: data.map((r) => String(r.rate_date)).sort()[0] ?? null,
    info: Object.fromEntries(
      data.map((r) => [
        String(r.currency),
        { date: String(r.rate_date), source: String(r.source) },
      ]),
    ),
  }
}
