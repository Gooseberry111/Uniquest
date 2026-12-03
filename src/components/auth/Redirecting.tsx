import { Navigate } from 'react-router'
import { Spinner } from '@/components/ui/feedback'

/** Go to another page, showing progress while it loads instead of a blank screen. */
export function Redirecting({ to }: { to: string }) {
  return (
    <div className="flex min-h-[70dvh] items-center justify-center">
      <Spinner className="size-7" label="Opening the page" />
      <Navigate to={to} replace />
    </div>
  )
}
