import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth } from '@/features/authentication/auth-context'
import { useStudentProfile } from '@/features/student/queries'
import { getLivingCosts, getProgrammeFacts, getRates, getUniversityFacts } from '@/services/facts'
import {
  deleteComparison,
  deletePlan,
  getPlan,
  listComparisons,
  listPlans,
  saveComparison,
  savePlan,
} from '@/services/finances'

export function useRates() {
  return useQuery({ queryKey: ['exchange-rates'], queryFn: getRates, staleTime: 60 * 60_000 })
}

export function useProgrammeFacts(slugs: readonly string[], nationality: string | null = null) {
  return useQuery({
    // 'me': the nationality is personal, so signing out clears it from memory.
    queryKey: ['me', 'programme-facts', slugs, nationality],
    queryFn: () => getProgrammeFacts(slugs, nationality),
    enabled: slugs.length > 0,
  })
}

export function useUniversityFacts(slugs: readonly string[]) {
  return useQuery({
    queryKey: ['university-facts', slugs],
    queryFn: () => getUniversityFacts(slugs),
    enabled: slugs.length > 0,
  })
}

export function useLivingCosts(countryId: string | undefined) {
  return useQuery({
    queryKey: ['living-costs', countryId],
    queryFn: () => getLivingCosts(countryId!),
    enabled: Boolean(countryId),
  })
}

// The currency amounts are shown in ---------------------------------------------------------

const CURRENCY_KEY = 'uniquest.currency'

function stored(): string | null {
  try {
    const v = localStorage.getItem(CURRENCY_KEY)
    return v && /^[A-Z]{3}$/.test(v) ? v : null
  } catch {
    return null
  }
}

/** The last one chosen, the one in the student's profile, or the given default. */
export function useDisplayCurrency(fallback = 'EUR') {
  const [chosen, setChosen] = useState(stored)
  const { data: profile } = useStudentProfile()
  return [
    chosen ?? profile?.budget.currency ?? fallback,
    (code: string) => {
      setChosen(code)
      try {
        localStorage.setItem(CURRENCY_KEY, code)
      } catch {
        // It still applies on this page.
      }
    },
  ] as const
}

// The student's own plans and comparisons -------------------------------------------------------

const plansKey = (userId: string | undefined) => ['me', userId, 'plans'] as const
const comparisonsKey = (userId: string | undefined) => ['me', userId, 'comparisons'] as const

export function usePlans() {
  const { user } = useAuth()
  return useQuery({ queryKey: plansKey(user?.id), queryFn: listPlans, enabled: Boolean(user) })
}

export function usePlan(id: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...plansKey(user?.id), id],
    queryFn: () => getPlan(id!),
    enabled: Boolean(user && id),
  })
}

export function useSavePlan() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: savePlan,
    onSuccess: () => client.invalidateQueries({ queryKey: plansKey(user?.id) }),
  })
}

export function useDeletePlan() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: deletePlan,
    onSuccess: () => client.invalidateQueries({ queryKey: plansKey(user?.id), exact: true }),
  })
}

export function useComparisons() {
  const { user } = useAuth()
  return useQuery({
    queryKey: comparisonsKey(user?.id),
    queryFn: listComparisons,
    enabled: Boolean(user),
  })
}

export function useSaveComparison() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: saveComparison,
    onSuccess: () => client.invalidateQueries({ queryKey: comparisonsKey(user?.id) }),
  })
}

export function useDeleteComparison() {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: deleteComparison,
    onSuccess: () => client.invalidateQueries({ queryKey: comparisonsKey(user?.id) }),
  })
}
