import { ShieldX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Redirecting } from '@/components/auth/Redirecting'
import { Button } from '@/components/ui/button'
import { EmptyState, Spinner } from '@/components/ui/feedback'
import { hasRole, useAuth, type AppRole } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

/**
 * Shows children only to signed-in users with at least `role`. This is a
 * convenience for the interface; the database enforces every permission.
 */
export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const { status, roles, rolesReady } = useAuth()
  const location = useLocation()

  if (status === 'loading' || (status === 'signed_in' && !rolesReady)) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-7" label="Checking your access" />
      </div>
    )
  }

  if (status !== 'signed_in') {
    const next = `${location.pathname}${location.search}`
    return <Redirecting to={`${paths.login}?${new URLSearchParams({ next }).toString()}`} />
  }

  if (!hasRole(roles, role)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-hero-gradient p-6">
        <title>No access | Uniquest</title>
        <EmptyState
          className="w-full max-w-lg bg-white"
          icon={ShieldX}
          titleAs="h1"
          title="You don’t have access to this area"
          description="The administration area is for Uniquest editors, reviewers and administrators. If you think you should have access, ask an administrator."
          action={
            <Button asChild>
              <Link to={paths.home}>Back to Uniquest</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return <>{children}</>
}
