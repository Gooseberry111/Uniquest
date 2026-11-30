/**
 * Environment validation. Deliberately dependency-free so it adds nothing to
 * the initial bundle (it runs on every page load).
 */

export interface AppEnv {
  supabaseUrl: string | undefined
  supabasePublishableKey: string | undefined
  siteUrl: string | undefined
  isSupabaseConfigured: boolean
}

/** Treat missing or whitespace-only values as "not set". */
function read(raw: Record<string, unknown>, key: string): string | undefined {
  const value = raw[key]
  if (typeof value !== 'string' || value.trim() === '') return undefined
  return value.trim()
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * Validate raw environment values. Pure, so it can be unit-tested.
 * Throws a readable error listing every invalid variable.
 */
export function parseEnv(raw: Record<string, unknown>): AppEnv {
  const supabaseUrl = read(raw, 'VITE_SUPABASE_URL')
  const supabasePublishableKey = read(raw, 'VITE_SUPABASE_PUBLISHABLE_KEY')
  const siteUrl = read(raw, 'VITE_SITE_URL')

  const problems: string[] = []
  if (supabaseUrl !== undefined && !isHttpUrl(supabaseUrl))
    problems.push('VITE_SUPABASE_URL: must be an http(s) URL')
  if (supabasePublishableKey !== undefined && supabasePublishableKey.length < 20)
    problems.push('VITE_SUPABASE_PUBLISHABLE_KEY: looks too short to be a valid key')
  if (siteUrl !== undefined && !isHttpUrl(siteUrl))
    problems.push('VITE_SITE_URL: must be an http(s) URL')

  if (problems.length) {
    const details = problems.map((p) => `  • ${p}`).join('\n')
    throw new Error(`Invalid environment variables:\n${details}\nCheck your .env.local file.`)
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    siteUrl: siteUrl?.replace(/\/$/, ''),
    isSupabaseConfigured: Boolean(supabaseUrl && supabasePublishableKey),
  }
}

export const env: AppEnv = parseEnv(import.meta.env)

/** Base URL used for auth redirects (email verification, password reset). */
export function getSiteUrl(): string {
  return env.siteUrl ?? window.location.origin
}
