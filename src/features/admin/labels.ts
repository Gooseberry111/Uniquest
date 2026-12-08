import type { AppRole } from '@/features/authentication/auth-context'

export const ACCESS_LABEL: Record<AppRole, string> = {
  student: 'Student',
  editor: 'Editor',
  reviewer: 'Reviewer',
  admin: 'Administrator',
}

export const ACCESS_DESCRIPTION: Record<AppRole, string> = {
  student: 'Their own profile, saved items and applications.',
  editor: 'Adds and edits records, then sends them for review.',
  reviewer: 'Also verifies or rejects what others sent. Never their own work.',
  admin: 'Everything, including access, settings and living costs.',
}

/** Day and time in the reader's language, e.g. "7 Dec 2026, 14:05". */
export function formatDateTime(value: string | null): string {
  if (!value) return ''
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}
