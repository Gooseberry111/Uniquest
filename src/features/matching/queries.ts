import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useAuth } from '@/features/authentication/auth-context'
import { useCountries, useDegreeLevels, useSubjects } from '@/features/discovery/queries'
import {
  deleteSavedSearch,
  getCandidates,
  getMatchingSettings,
  getRates,
  getSavedSearch,
  listSavedSearches,
  saveSearch,
} from '@/services/matching'
import type { References } from './criteria'
import { matchAll, type MatchSet } from './engine'
import type { MatchContext, MatchCriteria, MatchWeights, Rates } from './types'

export function useMatchingSettings() {
  return useQuery({
    queryKey: ['matching-settings'],
    queryFn: getMatchingSettings,
    staleTime: 5 * 60_000,
  })
}

export function useReferences(): References | null {
  const { data: levels } = useDegreeLevels()
  const { data: subjects } = useSubjects()
  const { data: countries } = useCountries()
  return useMemo(
    () => (levels && subjects && countries ? { levels, subjects, countries } : null),
    [levels, subjects, countries],
  )
}

export function matchContext(refs: References, weights: MatchWeights, rates: Rates): MatchContext {
  return {
    weights,
    rates,
    subjectParents: new Map(refs.subjects.map((s) => [s.id, s.parentId])),
    countryRegions: new Map(refs.countries.map((c) => [c.id, c.region])),
    today: new Date(),
  }
}

const NO_RATES: Rates = { perEuro: {}, date: null }

export interface Matches extends MatchSet {
  /** Programmes compared, and how many exist for this level and subject. */
  checked: number
  total: number
  weights: MatchWeights
  ratesDate: string | null
}

/** Compare the student's answers with every published programme that could fit. */
export function useMatches(criteria: MatchCriteria | null) {
  const refs = useReferences()
  const settings = useMatchingSettings()
  const rates = useQuery({
    queryKey: ['exchange-rates'],
    queryFn: getRates,
    staleTime: 60 * 60_000,
  })
  const { goals, budget } = criteria ?? {}
  const candidates = useQuery({
    // 'me': the answers are personal, so signing out clears them from memory.
    queryKey: [
      'me',
      'candidates',
      goals?.degreeLevelId,
      goals?.subjectIds,
      goals?.countryIds,
      budget?.nationality,
    ],
    queryFn: () => getCandidates(criteria!),
    enabled: Boolean(criteria?.goals.degreeLevelId),
  })

  const data = useMemo<Matches | undefined>(() => {
    if (!criteria || !refs || !settings.data || !candidates.data || rates.isPending)
      return undefined
    const { weights } = settings.data
    const r = rates.data ?? NO_RATES
    return {
      ...matchAll(candidates.data.candidates, criteria, matchContext(refs, weights, r)),
      checked: candidates.data.candidates.length,
      total: candidates.data.total,
      weights,
      ratesDate: r.date,
    }
  }, [criteria, refs, settings.data, candidates.data, rates.isPending, rates.data])

  const error = candidates.error ?? settings.error
  return {
    data,
    error,
    isPending: !data && !error,
    refetch: () => void Promise.all([candidates.refetch(), settings.refetch()]),
  }
}

// Saved searches ------------------------------------------------------------------------------

const savedKey = (userId: string | undefined) => ['me', userId, 'saved-searches'] as const

export function useSavedSearches() {
  const { user } = useAuth()
  return useQuery({
    queryKey: savedKey(user?.id),
    queryFn: listSavedSearches,
    enabled: Boolean(user),
  })
}

export function useSavedSearch(id: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...savedKey(user?.id), id],
    queryFn: () => getSavedSearch(id!),
    enabled: Boolean(user && id),
  })
}

export function useSaveSearch() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: saveSearch,
    onSuccess: () => client.invalidateQueries({ queryKey: savedKey(user?.id) }),
  })
}

export function useDeleteSavedSearch() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: deleteSavedSearch,
    onSuccess: () => client.invalidateQueries({ queryKey: savedKey(user?.id), exact: true }),
  })
}
