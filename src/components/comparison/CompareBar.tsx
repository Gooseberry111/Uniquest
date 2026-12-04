import { X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/authentication/auth-context'
import { selection, useSelection } from '@/features/comparison/selection'
import { cn } from '@/lib/utils'
import { compareUrl, paths } from '@/routes/paths'

/** Floats at the bottom while something is picked, until the comparison is opened. */
export function CompareBar() {
  const { latest, ...items } = useSelection()
  const { pathname } = useLocation()
  const { status } = useAuth()
  const picked = items[latest]
  // The calculator has its own bar, and the comparison itself needs none.
  if (!picked.length || pathname === paths.compare || pathname === paths.costCalculator) return null
  const noun = latest === 'programmes' ? 'programme' : 'university'
  const count =
    picked.length === 1
      ? `1 ${noun}`
      : `${picked.length} ${noun === 'programme' ? 'programmes' : 'universities'}`
  return (
    <section
      aria-label="Comparison"
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4',
        // Above the tab bar that signed-in students have on small screens.
        status === 'signed_in' && 'max-lg:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]',
      )}
    >
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-primary-deep py-2.5 pr-2.5 pl-4 text-white shadow-lift">
        <p className="min-w-0 flex-1 text-sm" role="status">
          <span className="block font-semibold">{count} to compare</span>
          <span className="block truncate text-xs text-white/75">
            {picked.length === 1
              ? 'Add another one to see them side by side'
              : picked.map((p) => p.name).join(', ')}
          </span>
        </p>
        <Button
          asChild
          size="sm"
          className="bg-white bg-none text-primary-deep shadow-none hover:bg-lavender"
        >
          <Link
            to={compareUrl(
              latest,
              picked.map((p) => p.slug),
            )}
          >
            Compare
          </Link>
        </Button>
        <button
          type="button"
          aria-label="Clear the comparison"
          onClick={() => selection.set(latest, [])}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}
