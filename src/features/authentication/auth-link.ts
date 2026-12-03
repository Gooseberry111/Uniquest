/**
 * Email links (confirm your address, reset your password) come back to the app
 * with a one-time code that the Supabase client exchanges for a session and
 * then removes from the address bar. This module is evaluated when the app
 * starts, before that can happen, so pages can tell how the visitor arrived.
 */
const arrival = new URLSearchParams(window.location.search)
const arrivalHash = new URLSearchParams(window.location.hash.slice(1))

const arrivedWithCode = arrival.has('code')
const arrivedWithError =
  arrival.has('error') ||
  arrival.has('error_code') ||
  arrivalHash.has('error') ||
  arrivalHash.has('error_code')

export type EmailLinkResult = 'none' | 'worked' | 'failed'

/** Call only once the session has finished loading. */
export function emailLinkResult(): EmailLinkResult {
  if (arrivedWithError) return 'failed'
  if (!arrivedWithCode) return 'none'
  // The code is only removed from the address after a successful exchange.
  return new URLSearchParams(window.location.search).has('code') ? 'failed' : 'worked'
}

// A password may be set without the old one only straight after a reset link.
const RECOVERY_KEY = 'uniquest-password-recovery'

export const passwordRecovery = {
  start: () => sessionStorage.setItem(RECOVERY_KEY, '1'),
  isActive: () => sessionStorage.getItem(RECOVERY_KEY) === '1',
  end: () => sessionStorage.removeItem(RECOVERY_KEY),
}
