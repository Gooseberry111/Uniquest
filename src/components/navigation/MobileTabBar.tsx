import { Compass, Heart, Home, User } from 'lucide-react'
import { NavLink } from 'react-router'
import { useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

const TABS = [
  { label: 'Home', to: paths.dashboard, icon: Home, end: true },
  { label: 'Explore', to: paths.universities, icon: Compass, end: false },
  { label: 'Saved', to: paths.dashboardSaved, icon: Heart, end: false },
  { label: 'Profile', to: paths.dashboardProfile, icon: User, end: false },
] as const

/** Bottom navigation on phones and tablets for signed-in students. */
export function MobileTabBar() {
  const { status } = useAuth()
  if (status !== 'signed_in') return null
  return (
    <>
      {/* Keeps the end of the page clear of the fixed bar. */}
      <div className="h-20 shrink-0 lg:hidden" aria-hidden="true" />
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map(({ label, to, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
                    isActive ? 'text-primary' : 'text-ink-secondary hover:text-ink',
                  )
                }
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
