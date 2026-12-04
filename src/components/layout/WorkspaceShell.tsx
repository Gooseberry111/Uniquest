import { ArrowLeft, LogOut, Menu, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { accountLabel, useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { NoticeBar } from './NoticeBar'
import { RestoreScroll } from './RestoreScroll'
import { RouteProgressBar } from './RouteProgressBar'

export interface WorkspaceNavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Highlight only on an exact match. */
  end?: boolean
  /** The feature is not built yet; the page behind the link says so. */
  later?: boolean
  count?: number
}

export interface WorkspaceShellProps {
  /** Accessible name of the navigation, e.g. "Administration". */
  navLabel: string
  menuLabel: string
  home: { to: string; label: string }
  groups: readonly { title: string; items: readonly WorkspaceNavItem[] }[]
  /** Small line under the person's name. */
  accountDetail?: string
  /** Next to the menu button on small screens. */
  headerAction?: ReactNode
  /** Extra chrome pinned to the screen, e.g. the mobile tab bar. */
  extra?: ReactNode
  mainClassName?: string
  children: ReactNode
}

function NavGroups({
  navLabel,
  groups,
  onNavigate,
}: Pick<WorkspaceShellProps, 'navLabel' | 'groups'> & { onNavigate?: () => void }) {
  return (
    <nav aria-label={navLabel} className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-3 text-xs font-semibold text-white/60">{group.title}</p>
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors lg:h-10',
                      isActive
                        ? 'bg-white text-primary-deep shadow-soft'
                        : 'text-white/75 hover:bg-white/10 hover:text-white',
                    )
                  }
                >
                  <item.icon className="size-[1.1rem] shrink-0" aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  {Boolean(item.count) && (
                    <span
                      className="rounded-full bg-primary-bright px-2 py-0.5 text-[0.6875rem] font-bold text-white"
                      aria-label={`${item.count} waiting`}
                    >
                      {item.count}
                    </span>
                  )}
                  {item.later && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6875rem] font-medium text-white/70">
                      Soon
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function AccountFooter({ detail }: { detail?: string }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { name } = accountLabel(user)
  const row =
    'flex h-10 items-center gap-3 rounded-xl px-3 text-left text-sm text-white/75 hover:bg-white/10 hover:text-white'
  return (
    <div className="flex flex-col gap-1 border-t border-white/10 pt-4">
      <div className="px-3">
        <p className="truncate text-sm font-semibold text-white">{name}</p>
        {detail && <p className="truncate text-xs text-white/60">{detail}</p>}
      </div>
      <Link to={paths.home} className={row}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Uniquest
      </Link>
      <button
        type="button"
        onClick={() => void signOut().then(() => navigate(paths.home))}
        className={row}
      >
        <LogOut className="size-4" aria-hidden="true" />
        Log out
      </button>
    </div>
  )
}

/** Purple sidebar frame shared by the student dashboard and the admin area. */
export function WorkspaceShell({
  navLabel,
  menuLabel,
  home,
  groups,
  accountDetail,
  headerAction,
  extra,
  mainClassName,
  children,
}: WorkspaceShellProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-dvh bg-lavender-soft">
      <a
        href="#workspace-main"
        className="sr-only z-[70] rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <RouteProgressBar />

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto bg-primary-deep px-4 py-5 lg:flex">
        <Link to={home.to} className="px-3" aria-label={home.label}>
          <Logo tone="inverse" size={30} />
        </Link>
        <div className="flex-1">
          <NavGroups navLabel={navLabel} groups={groups} />
        </div>
        <AccountFooter detail={accountDetail} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-primary-deep px-4 lg:hidden">
          <Link to={home.to} aria-label={home.label}>
            <Logo tone="inverse" size={28} />
          </Link>
          <div className="flex items-center gap-1">
            {headerAction}
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="inline-flex size-10 items-center justify-center rounded-xl text-white hover:bg-white/10"
                  aria-label={`Open ${menuLabel.toLowerCase()}`}
                >
                  <Menu className="size-5" aria-hidden="true" />
                </button>
              </SheetTrigger>
              <SheetContent
                side="right"
                title={menuLabel}
                hideTitle
                className="bg-primary-deep text-white [&_button[aria-label=Close]]:text-white"
              >
                <div className="flex h-full flex-col gap-6 pt-4">
                  <div className="flex-1">
                    <NavGroups
                      navLabel={navLabel}
                      groups={groups}
                      onNavigate={() => setOpen(false)}
                    />
                  </div>
                  <AccountFooter detail={accountDetail} />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        <main
          id="workspace-main"
          tabIndex={-1}
          className={cn(
            'flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-10 lg:py-10',
            mainClassName,
          )}
        >
          {children}
        </main>
      </div>
      {extra}
      <NoticeBar />
      <RestoreScroll />
    </div>
  )
}
