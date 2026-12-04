import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/authentication/auth-context'
import type { MatchCriteria } from '@/features/matching/types'
import {
  getStudentProfile,
  saveAcademic,
  saveBudget,
  saveEnglish,
  saveGoals,
} from '@/services/student'

/** Keys start with 'me' so signing out clears them in one go. */
const profileKey = (userId: string | undefined) => ['me', userId, 'profile'] as const

export function useStudentProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: profileKey(user?.id),
    queryFn: getStudentProfile,
    enabled: Boolean(user),
    staleTime: 60_000,
  })
}

/** Save one part of the profile, then reload it. */
export function useSaveProfile<T>(save: (values: T, userId: string) => Promise<void>) {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (values: T) => save(values, user!.id),
    onSuccess: () => client.invalidateQueries({ queryKey: profileKey(user?.id) }),
  })
}

/** Save any groups of answers to the student's profile. */
export async function saveAnswers(a: Partial<MatchCriteria>, userId: string): Promise<void> {
  if (a.goals) await saveGoals(a.goals)
  if (a.academic) await saveAcademic(a.academic, userId)
  if (a.english) await saveEnglish(a.english)
  if (a.budget) await saveBudget(a.budget, userId)
}
