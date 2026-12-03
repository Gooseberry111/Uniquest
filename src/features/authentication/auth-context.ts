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
  /** Supabase's error code, when there is one. */
  readonly code: string | undefined

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match an account.',
  email_not_confirmed: 'Please confirm your email address first. Check your inbox.',
  over_request_rate_limit: 'Too many attempts. Please wait a minute and try again.',
  over_email_send_rate_limit:
    'We’ve just sent an email to this address, or too many are going out right now. Please wait a few minutes and try again.',
  weak_password: 'Choose a stronger password: longer, with a mix of letters and numbers.',
  same_password: 'Choose a password you haven’t used on this account before.',
  email_address_invalid: 'That email address can’t be used. Check it for typos.',
  email_address_not_authorized: 'We can’t send email to this address yet. Please try again later.',
  user_already_exists: 'We couldn’t create that account. If you already have one, log in instead.',
  email_exists: 'We couldn’t create that account. If you already have one, log in instead.',
  signup_disabled: 'New accounts are closed at the moment.',
  session_expired: 'Your session has ended. Please log in again.',
  session_not_found: 'Your session has ended. Please log in again.',
}

/** Turn a Supabase auth error into one that is safe and useful to show. */
export function toAuthError(error: unknown, fallback = 'Sign in failed. Please try again.') {
  if (error instanceof AuthError) return error
  const { code, message = '' } = (error ?? {}) as { code?: string; message?: string }
  if (code && MESSAGES[code]) return new AuthError(MESSAGES[code], code)
  // Older servers send only a message.
  if (/invalid login credentials/i.test(message))
    return new AuthError(MESSAGES.invalid_credentials!, 'invalid_credentials')
  if (/email not confirmed/i.test(message))
    return new AuthError(MESSAGES.email_not_confirmed!, 'email_not_confirmed')
  if (/rate limit|too many/i.test(message))
    return new AuthError(MESSAGES.over_request_rate_limit!, 'over_request_rate_limit')
  if (error instanceof TypeError || /fetch|network/i.test(message))
    return new AuthError('We couldn’t reach Uniquest. Check your connection and try again.')
  return new AuthError(fallback, code)
}

/** Display name and email for the signed-in user. */
export function accountLabel(
  user: { email?: string | null; user_metadata?: Record<string, unknown> } | null,
) {
  const name =
    typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : ''
  return { name: name || user?.email || 'Your account', email: user?.email ?? '' }
}
