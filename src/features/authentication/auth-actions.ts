import { getSiteUrl } from '@/lib/env'
import { getSupabase } from '@/lib/supabase'
import { paths } from '@/routes/paths'
import { AuthError, toAuthError } from './auth-context'

/** Where email links land; the page then continues to `next`. */
function callbackUrl(next: string): string {
  return `${getSiteUrl()}${paths.authCallback}?${new URLSearchParams({ next }).toString()}`
}

async function attempt<T = unknown>(
  fn: (
    auth: Awaited<ReturnType<typeof getSupabase>>['auth'],
  ) => Promise<{ data: unknown; error: unknown }>,
  fallback: string,
): Promise<T> {
  let result: { data: unknown; error: unknown }
  try {
    result = await fn((await getSupabase()).auth)
  } catch (error) {
    throw toAuthError(error, fallback)
  }
  if (result.error) throw toAuthError(result.error, fallback)
  return result.data as T
}

/**
 * Create an account. Supabase answers identically for new and already
 * registered addresses, so this never reveals who has an account.
 */
export async function signUp(values: {
  fullName: string
  email: string
  password: string
}): Promise<'confirm_email' | 'signed_in'> {
  const data = await attempt<{ session: unknown }>(
    (auth) =>
      auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: { full_name: values.fullName },
          emailRedirectTo: callbackUrl(paths.welcome),
        },
      }),
    'We couldn’t create your account. Please try again.',
  )
  return data.session ? 'signed_in' : 'confirm_email'
}

export async function resendConfirmation(email: string): Promise<void> {
  await attempt(
    (auth) =>
      auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: callbackUrl(paths.welcome) },
      }),
    'We couldn’t send the email. Please try again.',
  )
}

export async function requestPasswordReset(email: string): Promise<void> {
  await attempt(
    (auth) => auth.resetPasswordForEmail(email, { redirectTo: callbackUrl(paths.resetPassword) }),
    'We couldn’t send the email. Please try again.',
  )
}

export async function setNewPassword(password: string): Promise<void> {
  await attempt(
    (auth) => auth.updateUser({ password }),
    'We couldn’t change your password. Please try again.',
  )
}

/** Check the signed-in person's password before a sensitive change. */
export async function confirmPassword(email: string, password: string): Promise<void> {
  try {
    await attempt((auth) => auth.signInWithPassword({ email, password }), 'Please try again.')
  } catch (error) {
    if (error instanceof AuthError && error.code === 'invalid_credentials')
      throw new AuthError('That isn’t your current password.', error.code)
    throw error
  }
}

export async function updateFullName(fullName: string): Promise<void> {
  const data = await attempt<{ user: { id: string } | null }>(
    (auth) => auth.updateUser({ data: { full_name: fullName } }),
    'We couldn’t save your name. Please try again.',
  )
  const db = await getSupabase()
  const { error } = await db
    .from('profiles')
    .update({ full_name: fullName })
    .eq('id', data.user?.id ?? '')
  if (error) throw new AuthError('We couldn’t save your name. Please try again.')
}

export async function deleteAccount(): Promise<void> {
  const db = await getSupabase()
  const { error } = await db.rpc('delete_my_account')
  if (error)
    throw new AuthError(
      error.code === '22023'
        ? error.message
        : 'We couldn’t delete your account. Nothing was removed. Please try again.',
    )
  // The account no longer exists, so only this browser's session is left to clear.
  await db.auth.signOut({ scope: 'local' })
}
