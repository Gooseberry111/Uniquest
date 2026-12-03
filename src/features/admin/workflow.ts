import { hasRole, type AppRole } from '@/features/authentication/auth-context'
import type { VerificationStatus } from '@/types/catalog'

/**
 * Which workflow actions to OFFER a user. This mirrors the rules in the
 * database's transition_record() so people never see buttons that would be
 * refused, but the database remains the only authority.
 */

export type WorkflowAction =
  | 'submit'
  | 'start_review'
  | 'verify'
  | 'reject'
  | 'needs_updating'
  | 'revise'
  | 'archive'
  | 'restore'

export interface ActionSpec {
  action: WorkflowAction
  to: VerificationStatus
  label: string
  tone: 'primary' | 'secondary' | 'danger' | 'quiet'
  needsNotes?: boolean
  confirm?: string
}

export const ACTIONS: Record<WorkflowAction, ActionSpec> = {
  submit: { action: 'submit', to: 'submitted', label: 'Submit for review', tone: 'primary' },
  start_review: {
    action: 'start_review',
    to: 'under_review',
    label: 'Start review',
    tone: 'secondary',
  },
  verify: {
    action: 'verify',
    to: 'verified',
    label: 'Verify and publish',
    tone: 'primary',
    confirm: 'You confirm every detail matches the official source. The record will be published.',
  },
  reject: { action: 'reject', to: 'rejected', label: 'Reject', tone: 'danger', needsNotes: true },
  needs_updating: {
    action: 'needs_updating',
    to: 'needs_updating',
    label: 'Flag as needing an update',
    tone: 'secondary',
    needsNotes: true,
  },
  revise: {
    action: 'revise',
    to: 'draft',
    label: 'Start a revision',
    tone: 'secondary',
    confirm:
      'The record will be taken offline and become an editable draft until it is reviewed and verified again.',
  },
  archive: {
    action: 'archive',
    to: 'archived',
    label: 'Archive',
    tone: 'quiet',
    confirm: 'The record will be removed from public view and from the review queue.',
  },
  restore: { action: 'restore', to: 'draft', label: 'Restore as draft', tone: 'secondary' },
}

export interface WorkflowContext {
  status: VerificationStatus
  roles: readonly AppRole[]
  userId: string | null
  submittedBy: string | null
  updatedBy: string | null
}

export interface WorkflowOptions {
  actions: ActionSpec[]
  /** Why reviewing is unavailable to this user, when relevant. */
  reviewBlockedReason: string | null
  canEdit: boolean
}

export function workflowOptions(ctx: WorkflowContext): WorkflowOptions {
  const isEditor = hasRole(ctx.roles, 'editor')
  const isReviewer = hasRole(ctx.roles, 'reviewer')
  const isAdmin = hasRole(ctx.roles, 'admin')
  const ownWork =
    Boolean(ctx.userId) && (ctx.userId === ctx.submittedBy || ctx.userId === ctx.updatedBy)
  const canReview = isReviewer && !ownWork
  const actions: WorkflowAction[] = []
  let reviewBlockedReason: string | null = null

  if (!isEditor) return { actions: [], reviewBlockedReason: null, canEdit: false }

  switch (ctx.status) {
    case 'draft':
    case 'rejected':
      actions.push('submit')
      break
    case 'submitted':
      if (canReview) actions.push('verify', 'start_review', 'reject')
      break
    case 'under_review':
      if (canReview) actions.push('verify', 'reject')
      break
    case 'verified':
      actions.push('needs_updating', 'revise')
      break
    case 'needs_updating':
      if (canReview) actions.push('verify')
      actions.push('revise')
      break
    case 'archived':
      if (isAdmin) actions.push('restore')
      break
  }
  if (isAdmin && ctx.status !== 'archived') actions.push('archive')

  if (['submitted', 'under_review', 'needs_updating'].includes(ctx.status)) {
    if (!isReviewer) reviewBlockedReason = 'A reviewer needs to check this record.'
    else if (ownWork)
      reviewBlockedReason =
        'You submitted or last edited this record, so another reviewer must review it.'
  }

  return {
    actions: actions.map((a) => ACTIONS[a]),
    reviewBlockedReason,
    canEdit: ctx.status === 'draft' || ctx.status === 'rejected',
  }
}

export const STATUS_LABEL: Record<VerificationStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  verified: 'Verified',
  rejected: 'Rejected',
  needs_updating: 'Needs updating',
  archived: 'Archived',
}
