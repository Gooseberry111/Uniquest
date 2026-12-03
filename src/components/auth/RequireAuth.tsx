import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { Redirecting } from '@/components/auth/Redirecting'
import { Spinner } from '@/components/ui/feedback'
import { useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

/** Shows children only to signed-in people; everyone else logs in first, then returns. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-7" label="Checking your session" />
      </div>
    )
  }
  if (status !== 'signed_in') {
    const next = `${location.pathname}${location.search}`
    return <Redirecting to={`${paths.login}?${new URLSearchParams({ next }).toString()}`} />
  }
  return <>{children}</>
}
