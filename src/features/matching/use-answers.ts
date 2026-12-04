import { useMemo, useState } from 'react'
import { useAuth } from '@/features/authentication/auth-context'
import { useStudentProfile } from '@/features/student/queries'
import { EMPTY_CRITERIA, sameCriteria, toCriteria } from './criteria'
import { clearDraft } from './draft'
import { readDraft, writeDraft } from './draft-storage'
import type { MatchCriteria } from './types'

/**
 * The answers being matched. They start from the student's profile (or empty for
 * guests) and can be changed freely without touching the profile.
 */
export function useAnswers() {
  const { status, user } = useAuth()
  const userId = user?.id ?? null
  const profile = useStudentProfile()
  const [edited, setEdited] = useState<{ owner: string | null; criteria: MatchCriteria | null }>()
  const draft = useMemo(() => readDraft(userId), [userId])
  const mine = edited && edited.owner === userId ? edited.criteria : draft

  // The same object until something changes, so results aren't worked out twice.
  const saved = useMemo(() => (profile.data ? toCriteria(profile.data) : null), [profile.data])
  return {
    ready: status !== 'loading' && (status !== 'signed_in' || !profile.isPending || mine !== null),
    answers: mine ?? saved ?? EMPTY_CRITERIA,
    /** The answers differ from the saved profile. */
    changed: mine !== null && saved !== null && !sameCriteria(mine, saved),
    update(criteria: MatchCriteria) {
      const next = toCriteria(criteria)
      writeDraft(next, userId)
      setEdited({ owner: userId, criteria: next })
    },
    /** Drop the changes and use the profile again. */
    reset() {
      clearDraft()
      setEdited({ owner: userId, criteria: null })
    },
  }
}
