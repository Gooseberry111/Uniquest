import { Heart } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

export interface SaveButtonProps {
  /** What is being saved, for the accessible label ("Save Test University"). */
  itemName: string
  variant?: 'icon' | 'full'
  className?: string
}

/**
 * Takes guests to log in and back. Saving itself arrives in Phase 7, so for
 * signed-in students the button stays hidden rather than doing nothing.
 */
export function SaveButton({ itemName, variant = 'icon', className }: SaveButtonProps) {
  const location = useLocation()
  const { status } = useAuth()
  const next = `${location.pathname}${location.search}`
  const to = `${paths.login}?${new URLSearchParams({ next }).toString()}`

  if (status === 'signed_in') return null

  if (variant === 'full') {
    return (
      <Link
        to={to}
        className={cn(
          'inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary',
          className,
        )}
        aria-label={`Save ${itemName} (log in required)`}
        title="Log in to save"
      >
        <Heart className="size-4" aria-hidden="true" />
        Save
      </Link>
    )
  }

  return (
    <Link
      to={to}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full border border-line bg-white/90 text-ink-secondary backdrop-blur transition-colors hover:border-primary/40 hover:text-primary',
        className,
      )}
      aria-label={`Save ${itemName} (log in required)`}
      title="Log in to save"
    >
      <Heart className="size-[1.1rem]" aria-hidden="true" />
    </Link>
  )
}
