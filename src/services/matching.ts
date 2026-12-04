import { readWeights } from '@/features/matching/engine'
import type {
  Candidate,
  EligibilityStatus,
  MatchCategory,
  MatchCriteria,
  MatchResult,
  MatchWeights,
} from '@/features/matching/types'
import { mapCandidate, num, run, save, type Row } from './facts'

/** Data behind matching. Programmes are public records; saved searches are the student's own. */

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
  return save<string>((db) =>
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
}

export async function deleteSavedSearch(id: string): Promise<void> {
  await run((db) => db.from('match_sessions').delete().eq('id', id))
}
