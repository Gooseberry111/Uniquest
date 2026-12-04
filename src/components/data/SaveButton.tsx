import { Heart } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/features/authentication/auth-context'
import { pendingSave } from '@/features/workspace/pending-save'
import { useSaved, useToggleSaved } from '@/features/workspace/queries'
import type { SavedKind } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { loginThen } from '@/routes/paths'

export interface SaveButtonProps {
  kind: SavedKind
  id: string
  /** What is being saved, for the accessible label ("Save Test University"). */
  itemName: string
  variant?: 'icon' | 'full'
  className?: string
}

const look = (variant: 'icon' | 'full', on: boolean) =>
  cn(
    'inline-flex items-center justify-center border transition-colors',
    variant === 'icon'
      ? 'size-10 rounded-full backdrop-blur'
      : 'h-11 gap-2 rounded-xl px-4 text-sm font-semibold',
    on
      ? 'border-primary/30 bg-lavender text-primary hover:bg-[#ddd2ff]'
      : variant === 'icon'
        ? 'border-line bg-white/90 text-ink-secondary hover:border-primary/40 hover:text-primary'
        : 'border-line bg-white text-ink hover:border-primary/40 hover:bg-lavender-soft hover:text-primary',
  )

/** Saves something to the dashboard, or removes it. Guests log in first, and it is saved then. */
export function SaveButton({ kind, id, itemName, variant = 'icon', className }: SaveButtonProps) {
  const { status } = useAuth()
  const { pathname, search } = useLocation()
  const { data: saved } = useSaved()
  const { mutate } = useToggleSaved()
  const on = saved?.[kind].some((i) => i.id === id) ?? false
  const iconSize = variant === 'icon' ? 'size-[1.1rem]' : 'size-4'

  // What was clicked before logging in.
  useEffect(() => {
    if (saved && pendingSave.take(kind, id) && !on) mutate({ kind, id, name: itemName, on: true })
  }, [saved, on, kind, id, itemName, mutate])

  if (status !== 'signed_in')
    return (
      <Link
        to={loginThen(`${pathname}${search}`)}
        onClick={() => pendingSave.remember(kind, id)}
        className={cn(look(variant, false), className)}
        aria-label={`Save ${itemName} (log in required)`}
        title="Log in to save"
      >
        <Heart className={iconSize} aria-hidden="true" />
        {variant === 'full' && 'Save'}
      </Link>
    )

  return (
    <button
      type="button"
      // With text, the changing label already says it.
      aria-pressed={variant === 'icon' ? on : undefined}
      aria-label={variant === 'icon' ? `Save ${itemName}` : undefined}
      title={on ? 'Remove from saved' : 'Save'}
      disabled={!saved}
      onClick={() => mutate({ kind, id, name: itemName, on: !on })}
      className={cn(look(variant, on), 'disabled:opacity-60', className)}
    >
      <Heart className={cn(iconSize, on && 'fill-current')} aria-hidden="true" />
      {variant === 'full' && (on ? 'Saved' : 'Save')}
    </button>
  )
}
