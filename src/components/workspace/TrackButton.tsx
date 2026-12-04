import { ClipboardCheck, ClipboardPlus } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/features/authentication/auth-context'
import { useApplications } from '@/features/workspace/queries'
import { cn } from '@/lib/utils'
import { loginThen, newApplicationUrl, paths } from '@/routes/paths'

/** Starts tracking an application for a programme, or opens the one that exists. */
export function TrackButton({
  programmeId,
  slug,
  className,
}: {
  programmeId: string
  slug: string
  className?: string
}) {
  const { status } = useAuth()
  const { data } = useApplications()
  const existing = data?.find((a) => a.programmeId === programmeId)
  const start = newApplicationUrl(slug)
  const Icon = existing ? ClipboardCheck : ClipboardPlus
  return (
    <Link
      to={
        existing
          ? paths.dashboardApplication(existing.id)
          : status === 'signed_in'
            ? start
            : loginThen(start)
      }
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary',
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {existing ? 'View application' : 'Track application'}
    </Link>
  )
}
