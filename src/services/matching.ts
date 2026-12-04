import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import { readWeights } from '@/features/matching/engine'
import type {
  Candidate,
  CandidateFee,
  CandidateIntake,
  CandidateLanguage,
  CandidateLivingCost,
  CandidateRequirement,
  CandidateScholarship,
  EligibilityStatus,
  MatchCategory,
  MatchCriteria,
  MatchResult,
  MatchWeights,
  Rates,
} from '@/features/matching/types'
import type { InstitutionType, VerificationStatus } from '@/types/catalog'
import { toCatalogError } from './errors'

/** Data behind matching. Programmes are public records; saved searches are the student's own. */

type Row = Record<string, unknown>

async function run<T>(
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

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
const str = (v: unknown) => (typeof v === 'string' && v.length ? v : null)
const rows = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : [])

function mapCandidate(r: Row): Candidate {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    durationMonths: num(r.duration_months),
    teachingLanguages: Array.isArray(r.teaching_languages) ? r.teaching_languages.map(String) : [],
    subjectId: str(r.subject_id),
    subjectName: str(r.subject_name),
    university: {
      slug: String(r.university_slug),
      name: String(r.university_name),
      institutionType: r.institution_type as InstitutionType,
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
    living: rows(r.living).map((l) => ({
      category: l.category as CandidateLivingCost['category'],
      min: Number(l.min),
      max: Number(l.max),
      currency: String(l.currency),
      year: Number(l.year),
      city: Boolean(l.city),
    })),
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
    verification: {
      status: r.verification_status as VerificationStatus,
      lastVerifiedAt: str(r.last_verified_at),
    },
  }
}

export interface CandidateList {
  candidates: Candidate[]
  /** Published programmes that fit the level and subjects, including any not loaded. */
  total: number
}

export async function getCandidates(m: MatchCriteria): Promise<CandidateList> {
  if (!m.goals.degreeLevelId) return { candidates: [], total: 0 }
  const data = await run<Row[]>((db) =>
    db.rpc('match_candidates', {
      p_degree_level: m.goals.degreeLevelId,
      p_subjects: m.goals.subjectIds,
      p_countries: m.goals.countryIds,
      p_nationality: m.budget.nationality,
    }),
  )
  return { candidates: data.map(mapCandidate), total: Number(data[0]?.total_count ?? 0) }
}

export async function getRates(): Promise<Rates> {
  const data = await run<Row[]>((db) =>
    db.from('latest_exchange_rates').select('currency,rate,rate_date'),
  )
  return {
    perEuro: Object.fromEntries(data.map((r) => [String(r.currency), Number(r.rate)])),
    date: data.map((r) => String(r.rate_date)).sort()[0] ?? null,
  }
}

export interface MatchingSettings {
  weights: MatchWeights
  assistantEnabled: boolean
}

export async function getMatchingSettings(): Promise<MatchingSettings> {
  const data = await run<Row[]>((db) =>
    db.from('platform_settings').select('key,value').in('key', ['matching_weights', 'assistant']),
  )
  const value = (key: string) => data.find((r) => r.key === key)?.value
  return {
    weights: readWeights(value('matching_weights')),
    assistantEnabled: (value('assistant') as { enabled?: unknown } | undefined)?.enabled === true,
  }
}

// Saved searches ---------------------------------------------------------------------------

export interface SavedSearch {
  id: string
  title: string
  criteria: MatchCriteria
  createdAt: string
}

export interface SavedSearchResults extends SavedSearch {
  /** What each programme looked like when the search was saved, by programme id. */
  before: Record<string, { score: number | null; eligibility: EligibilityStatus }>
}

const mapSaved = (r: Row): SavedSearch => ({
  id: String(r.id),
  title: String(r.title),
  criteria: r.criteria as MatchCriteria,
  createdAt: String(r.created_at),
})

export async function listSavedSearches(): Promise<SavedSearch[]> {
  const data = await run<Row[]>((db) =>
    db
      .from('match_sessions')
      .select('id,title,criteria,created_at')
      .order('created_at', { ascending: false }),
  )
  return data.map(mapSaved)
}

export async function getSavedSearch(id: string): Promise<SavedSearchResults | null> {
  const [session] = await run<Row[]>((db) =>
    db.from('match_sessions').select('id,title,criteria,created_at').eq('id', id),
  )
  if (!session) return null
  const results = await run<Row[]>((db) =>
    db.from('match_results').select('programme_id,score,eligibility').eq('session_id', id),
  )
  return {
    ...mapSaved(session),
    before: Object.fromEntries(
      results.map((r) => [
        String(r.programme_id),
        { score: num(r.score), eligibility: r.eligibility as EligibilityStatus },
      ]),
    ),
  }
}

export async function saveSearch(input: {
  title: string
  criteria: MatchCriteria
  weights: MatchWeights
  results: readonly MatchResult[]
}): Promise<string> {
  try {
    return await run<string>((db) =>
      db.rpc('save_match_session', {
        p_title: input.title.slice(0, 160),
        p_criteria: input.criteria,
        p_weights: input.weights,
        p_results: input.results.map((r) => ({
          programme_id: r.candidate.id,
          score: r.score,
          eligibility: r.eligibility.status,
          category: r.category as MatchCategory,
        })),
      }),
    )
  } catch (error) {
    const cause = (error as Error).cause as { code?: string; message?: string } | undefined
    if (cause?.code === '22023' && cause.message) throw new Error(cause.message, { cause: error })
    throw error
  }
}

export async function deleteSavedSearch(id: string): Promise<void> {
  await run((db) => db.from('match_sessions').delete().eq('id', id))
}
