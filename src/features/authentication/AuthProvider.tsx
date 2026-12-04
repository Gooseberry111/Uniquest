import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { env } from '@/lib/env'
import { getSupabase } from '@/lib/supabase'
import { AuthContext, toAuthError, type AppRole, type AuthState } from './auth-context'
// Importing this here also records how the visitor arrived, at app start.
import { passwordRecovery } from './auth-link'
import { selection } from '@/features/comparison/selection'
import { clearCostDraft } from '@/features/finances/draft-key'
import { clearDraft } from '@/features/matching/draft'

async function fetchRoles(): Promise<AppRole[]> {
  try {
    const db = await getSupabase()
    const { data, error } = await db.rpc('my_roles')
    return error ? [] : ((data as AppRole[] | null) ?? [])
  } catch {
    return []
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  /** null while the signed-in user's roles are still loading. */
  const [roles, setRoles] = useState<AppRole[] | null>(null)
  const [status, setStatus] = useState<AuthState['status']>(
    env.isSupabaseConfigured ? 'loading' : 'unavailable',
  )
  const currentUser = useRef<string | null>(null)

  /** Apply a session. Roles reload only when the person changes, not on token refresh. */
  const applySession = useCallback(
    (next: Session | null) => {
      const userId = next?.user.id ?? null
      setSession(next)
      setStatus(next ? 'signed_in' : 'signed_out')
      if (userId === currentUser.current) return
      currentUser.current = userId
      setRoles(null)
      // Never show one person's data to the next.
      queryClient.removeQueries({ queryKey: ['admin'] })
      queryClient.removeQueries({ queryKey: ['me'] })
      if (userId) {
        void fetchRoles().then((r) => {
          if (currentUser.current === userId) setRoles(r)
        })
      }
    },
    [queryClient],
  )

  useEffect(() => {
    if (!env.isSupabaseConfigured) return
    let cancelled = false
    let unsubscribe: (() => void) | undefined

    getSupabase()
      .then((db) => {
        if (cancelled) return
        // Fires immediately with the stored session, then on every change.
        const { data } = db.auth.onAuthStateChange((_event, next) => {
          if (!cancelled) applySession(next)
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch(() => {
        if (!cancelled) setStatus('signed_out')
      })

    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [applySession])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const db = await getSupabase()
      const { data, error } = await db.auth.signInWithPassword({ email, password })
      if (error) throw toAuthError(error)
      applySession(data.session)
    },
    [applySession],
  )

  const signOut = useCallback(async () => {
    const db = await getSupabase()
    await db.auth.signOut()
    passwordRecovery.end()
    clearDraft()
    clearCostDraft()
    selection.clear()
    applySession(null)
  }, [applySession])

  const value = useMemo<AuthState>(
    () => ({
      status,
      user: session?.user ?? null,
      roles: roles ?? [],
      rolesReady: roles !== null,
      signIn,
      signOut,
    }),
    [status, session, roles, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
