import { describe, expect, it } from 'vitest'
import { parseEnv } from '@/lib/env'

const validKey = 'sb_publishable_abcdefghijklmnopqrstuvwxyz'

describe('parseEnv', () => {
  it('accepts an empty environment (Supabase not configured yet)', () => {
    const env = parseEnv({})
    expect(env.isSupabaseConfigured).toBe(false)
    expect(env.supabaseUrl).toBeUndefined()
  })

  it('treats empty strings as unset', () => {
    const env = parseEnv({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '  ' })
    expect(env.isSupabaseConfigured).toBe(false)
  })

  it('marks Supabase configured only when both URL and key are present', () => {
    expect(parseEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co' }).isSupabaseConfigured).toBe(
      false,
    )
    const env = parseEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: validKey,
    })
    expect(env.isSupabaseConfigured).toBe(true)
    expect(env.supabasePublishableKey).toBe(validKey)
  })

  it('strips a trailing slash from the site URL', () => {
    expect(parseEnv({ VITE_SITE_URL: 'https://uniquest.app/' }).siteUrl).toBe(
      'https://uniquest.app',
    )
  })

  it('rejects malformed values with a readable message', () => {
    expect(() => parseEnv({ VITE_SUPABASE_URL: 'not-a-url' })).toThrow(/VITE_SUPABASE_URL/)
    expect(() => parseEnv({ VITE_SUPABASE_URL: 'ftp://abc.supabase.co' })).toThrow(
      /VITE_SUPABASE_URL/,
    )
    expect(() => parseEnv({ VITE_SUPABASE_PUBLISHABLE_KEY: 'short' })).toThrow(
      /VITE_SUPABASE_PUBLISHABLE_KEY/,
    )
  })
})
