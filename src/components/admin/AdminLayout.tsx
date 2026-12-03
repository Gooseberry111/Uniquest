import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  FileCheck2,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { RestoreScroll } from '@/components/layout/RestoreScroll'
import { RouteProgressBar } from '@/components/layout/RouteProgressBar'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useVerificationQueue } from '@/features/admin/queries'
import { accountLabel, hasRole, useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

interface NavEntry {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
  later?: boolean
}

const DATA_NAV: NavEntry[] = [
  { label: 'Overview', to: paths.admin, icon: LayoutDashboard, end: true },
  { label: 'Universities', to: paths.adminUniversities, icon: Building2 },
  { label: 'Programmes', to: paths.adminProgrammes, icon: BookOpen },
  { label: 'Scholarships', to: paths.adminScholarships, icon: HandCoins },
  { label: 'Verification', to: paths.adminVerification, icon: FileCheck2 },
]

const PLATFORM_NAV: NavEntry[] = [
  { label: 'Users', to: paths.adminUsers, icon: Users, later: true },
  { label: 'Editors', to: paths.adminEditors, icon: UserCog, later: true },
  { label: 'Reports', to: paths.adminReports, icon: BarChart3, later: true },
  { label: 'Settings', to: paths.adminSettings, icon: Settings, later: true },
]

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { roles } = useAuth()
  const { data: queue } = useVerificationQueue()
  const pending = hasRole(roles, 'reviewer') ? (queue?.length ?? 0) : 0

  const link = (entry: NavEntry) => (
    <li key={entry.to}>
      <NavLink
        to={entry.to}
        end={entry.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
            isActive
              ? 'bg-white text-primary-deep shadow-soft'
              : 'text-white/75 hover:bg-white/10 hover:text-white',
          )
        }
      >
        <entry.icon className="size-[1.1rem] shrink-0" aria-hidden="true" />
        <span className="flex-1">{entry.label}</span>
        {entry.to === paths.adminVerification && pending > 0 && (
          <span
            className="rounded-full bg-primary-bright px-2 py-0.5 text-[0.6875rem] font-bold text-white"
            aria-label={`${pending} waiting`}
          >
            {pending}
          </span>
        )}
        {entry.later && (
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.625rem] font-semibold text-white/60 uppercase">
            Soon
          </span>
        )}
      </NavLink>
    </li>
  )

  return (
    <nav aria-label="Administration" className="flex flex-col gap-6">
      <div>
        <p className="mb-2 px-3 text-[0.6875rem] font-semibold tracking-[0.08em] text-white/50 uppercase">
          Catalogue
        </p>
        <ul className="flex flex-col gap-1">{DATA_NAV.map(link)}</ul>
      </div>
      <div>
        <p className="mb-2 px-3 text-[0.6875rem] font-semibold tracking-[0.08em] text-white/50 uppercase">
          Platform
        </p>
        <ul className="flex flex-col gap-1">{PLATFORM_NAV.map(link)}</ul>
      </div>
    </nav>
  )
}

function AccountFooter() {
  const { user, roles, signOut } = useAuth()
  const navigate = useNavigate()
  const { name } = accountLabel(user)
  const topRole =
    (['admin', 'reviewer', 'editor'] as const).find((r) => hasRole(roles, r)) ?? 'student'
  return (
    <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
      <div className="px-3">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        <p className="text-xs text-white/60 capitalize">{topRole}</p>
      </div>
      <Link
        to={paths.home}
        className="flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-white/75 hover:bg-white/10 hover:text-white"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Uniquest
      </Link>
      <button
        type="button"
        onClick={() => void signOut().then(() => navigate(paths.home))}
        className="flex h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-white/75 hover:bg-white/10 hover:text-white"
      >
        <LogOut className="size-4" aria-hidden="true" />
        Log out
      </button>
    </div>
  )
}

export function AdminLayout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-dvh bg-lavender-soft">
      <a
        href="#admin-main"
        className="sr-only z-[70] rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <RouteProgressBar />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 overflow-y-auto bg-primary-deep px-4 py-6 lg:flex">
        <Link to={paths.admin} className="px-3" aria-label="Uniquest administration">
          <Logo tone="inverse" size={30} />
        </Link>
        <div className="flex-1">
          <NavList />
        </div>
        <AccountFooter />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-primary-deep px-4 lg:hidden">
          <Link to={paths.admin} aria-label="Uniquest administration">
            <Logo tone="inverse" size={28} />
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-xl text-white hover:bg-white/10"
                aria-label="Open admin menu"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              title="Admin menu"
              hideTitle
              className="bg-primary-deep text-white [&_button[aria-label=Close]]:text-white"
            >
              <div className="flex h-full flex-col gap-6 pt-4">
                <div className="flex-1">
                  <NavList onNavigate={() => setOpen(false)} />
                </div>
                <AccountFooter />
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main
          id="admin-main"
          tabIndex={-1}
          className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-10 lg:py-10"
        >
          <Outlet />
        </main>
      </div>
      <RestoreScroll />
    </div>
  )
}
