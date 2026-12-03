import { LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link, useNavigate } from 'react-router'
import { accountLabel, hasRole, useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

/** Avatar button with the signed-in user's menu. */
export function AccountMenu() {
  const { user, roles, signOut } = useAuth()
  const navigate = useNavigate()
  const { name, email } = accountLabel(user)
  const initial = (name.trim()[0] ?? '?').toUpperCase()
  const item =
    'flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink outline-none data-highlighted:bg-lavender-soft data-highlighted:text-primary'

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className="inline-flex size-10 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white shadow-glow ring-2 ring-white transition-transform hover:scale-105"
        aria-label={`Account menu for ${name}`}
      >
        {initial}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          className="z-50 min-w-60 rounded-2xl border border-line bg-white/95 p-1.5 shadow-lift backdrop-blur-xl data-[state=open]:animate-fade-in"
        >
          <div className="px-3 pt-2 pb-2.5">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            {email && name !== email && (
              <p className="truncate text-xs text-ink-secondary">{email}</p>
            )}
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {hasRole(roles, 'editor') && (
            <DropdownMenu.Item asChild>
              <Link to={paths.admin} className={item}>
                <ShieldCheck className="size-4" aria-hidden="true" />
                Admin
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item asChild>
            <Link to={paths.dashboard} className={item}>
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Dashboard
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item
            className={item}
            onSelect={() => {
              void signOut().then(() => navigate(paths.home))
            }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Log out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
