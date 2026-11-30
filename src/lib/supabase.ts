import type { SupabaseClient } from '@supabase/supabase-js'
import { env } from './env'

/**
 * Browser Supabase client.
 *
 * Uses ONLY the publishable (anon) key. Every table is protected by Row
 * Level Security, so this key grants nothing beyond what RLS allows.
 * Privileged operations (service role, OpenAI, email) run exclusively in
 * Supabase Edge Functions.
 *
 * The SDK is loaded on demand: the page paints first, then the client loads
 * in a separate chunk. It is created once and reused.
 *
 * TODO(Phase 3): add the generated `Database` type as a generic parameter.
 */
let clientPromise: Promise<SupabaseClient> | null = null

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      'Supabase is not configured. Copy .env.example to .env.local and set ' +
        'VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
    )
    this.name = 'SupabaseNotConfiguredError'
  }
}

export function getSupabase(): Promise<SupabaseClient> {
  const { supabaseUrl, supabasePublishableKey } = env
  if (!supabaseUrl || !supabasePublishableKey) {
    return Promise.reject(new SupabaseNotConfiguredError())
  }
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    }),
  )
  return clientPromise
}
