import { z } from '@/lib/zod'
import { toCriteria } from './criteria'
import { DRAFT_KEY } from './draft'
import type { MatchCriteria } from './types'

/**
 * Unsaved answers live in this browser tab only and disappear when it closes.
 * Answers typed by one person are never shown to another account.
 */
const draftSchema = z.object({
  owner: z.string().nullable(),
  criteria: z.object({
    goals: z.object({
      degreeLevelId: z.string().nullable(),
      countryIds: z.array(z.string()),
      subjectIds: z.array(z.string()),
      intakeMonth: z.number().nullable(),
      intakeYear: z.number().nullable(),
      maxDurationMonths: z.number().nullable(),
      institutionType: z.enum(['public', 'private']).nullable(),
    }),
    academic: z.looseObject({ qualificationLevel: z.string() }).nullable(),
    english: z.object({ status: z.string().nullable(), scores: z.array(z.looseObject({})) }),
    budget: z.object({
      nationality: z.string().nullable(),
      currency: z.string().nullable(),
      maxTuitionPerYear: z.number().nullable(),
      maxTotalPerYear: z.number().nullable(),
      scholarshipNeed: z.string().nullable(),
    }),
  }),
})

export function readDraft(userId: string | null): MatchCriteria | null {
  try {
    const parsed = draftSchema.safeParse(JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null'))
    if (!parsed.success) return null
    const { owner, criteria } = parsed.data
    // A guest's answers stay with them when they log in.
    return owner === null || owner === userId ? (criteria as unknown as MatchCriteria) : null
  } catch {
    return null
  }
}

export function writeDraft(criteria: MatchCriteria, userId: string | null): void {
  try {
    sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ owner: userId, criteria: toCriteria(criteria) }),
    )
  } catch {
    // Private browsing or a full disk: the answers still work on this page.
  }
}
