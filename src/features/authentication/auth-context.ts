import type { User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type AppRole = 'student' | 'editor' | 'reviewer' | 'admin'

const ROLE_RANK: Record<AppRole, number> = { student: 0, editor: 1, reviewer: 2, admin: 3 }

export interface AuthState {
  /** 'loading' until the stored session has been checked. */
  status: 'loading' | 'signed_out' | 'signed_in' | 'unavailable'
  user: User | null
  roles: AppRole[]
  /** False until the signed-in user's roles have loaded. */
  rolesReady: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

/**
 * Whether the user holds a role at or above `required` (roles are cumulative).
 * For deciding what to SHOW only: the database enforces every permission.
 */
export function hasRole(roles: readonly AppRole[], required: AppRole): boolean {
  return roles.some((r) => ROLE_RANK[r] >= ROLE_RANK[required])
}

/** Allow only same-site paths as post-login redirects (blocks open redirects). */
export function safeRedirect(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return fallback
  return next
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

/** Translate Supabase auth errors into messages that are safe to show. */
export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message))
    return 'That email and password don’t match an account.'
  if (/email not confirmed/i.test(message))
    return 'Please confirm your email address first. Check your inbox.'
  if (/rate limit|too many/i.test(message))
    return 'Too many attempts. Please wait a minute and try again.'
  if (/fetch|network/i.test(message))
    return 'We couldn’t reach Uniquest. Check your connection and try again.'
  return 'Sign in failed. Please try again.'
}

/** Display name and email for the signed-in user. */
export function accountLabel(
  user: { email?: string | null; user_metadata?: Record<string, unknown> } | null,
) {
  const name =
    typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : ''
  return { name: name || user?.email || 'Your account', email: user?.email ?? '' }
}
