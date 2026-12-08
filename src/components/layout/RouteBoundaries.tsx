import { RotateCcw } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { reportError } from '@/lib/monitoring'
import { Button } from '@/components/ui/button'
import { ErrorState, Spinner } from '@/components/ui/feedback'
import NotFoundPage from '@/pages/NotFoundPage'
import { paths } from '@/routes/paths'
import { Container } from './Container'

/**
 * Catches errors thrown while rendering or loading a route.
 * Shown inside the layout so navigation remains usable.
 */
/** Sends a page's error to monitoring once. Missing pages aren't faults. */
function useReportRouteError(error: unknown) {
  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportError(error)
  }, [error])
}

export function RouteErrorBoundary() {
  const error = useRouteError()
  useReportRouteError(error)

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />
  }

  if (import.meta.env.DEV) {
    console.error(error)
  }

  return (
    <Container className="flex flex-1 items-center py-16">
      <title>Something went wrong | Uniquest</title>
      <ErrorState
        className="w-full"
        description="An unexpected error stopped this page from loading. Please try again."
        action={
          <>
            <Button onClick={() => window.location.reload()}>
              <RotateCcw aria-hidden="true" />
              Reload page
            </Button>
            <Button asChild variant="outline">
              <Link to={paths.home}>Go to homepage</Link>
            </Button>
          </>
        }
      />
    </Container>
  )
}

/** Last-resort boundary for errors in the layout itself (no header/footer available). */
export function RootErrorBoundary() {
  useReportRouteError(useRouteError())
  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <ErrorState
        className="w-full max-w-lg"
        description="Uniquest failed to load. Please refresh the page."
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
      />
    </div>
  )
}

/** Shown while the first lazy-loaded route is being fetched. */
export function RouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner className="size-7" label="Loading Uniquest" />
    </div>
  )
}
