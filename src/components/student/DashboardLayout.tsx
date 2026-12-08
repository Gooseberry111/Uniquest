import {
  Bell,
  ClipboardList,
  Heart,
  LayoutDashboard,
  Settings,
  Target,
  User,
  Wallet,
} from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { CompareBar } from '@/components/comparison/CompareBar'
import { WorkspaceShell } from '@/components/layout/WorkspaceShell'
import { MobileTabBar } from '@/components/navigation/MobileTabBar'
import { accountLabel, useAuth } from '@/features/authentication/auth-context'
import { useUnreadCount } from '@/features/workspace/queries'
import { paths } from '@/routes/paths'

const groups = (unread: number) => [
  {
    title: 'Your search',
    items: [
      { label: 'Overview', to: paths.dashboard, icon: LayoutDashboard, end: true },
      { label: 'My matches', to: paths.dashboardMatches, icon: Target },
      { label: 'Saved', to: paths.dashboardSaved, icon: Heart },
      { label: 'Applications', to: paths.dashboardApplications, icon: ClipboardList },
      { label: 'Financial plans', to: paths.dashboardFinancialPlans, icon: Wallet },
    ],
  },
  {
    title: 'Your account',
    items: [
      { label: 'Profile', to: paths.dashboardProfile, icon: User },
      { label: 'Notifications', to: paths.dashboardNotifications, icon: Bell, count: unread },
      { label: 'Settings', to: paths.dashboardSettings, icon: Settings },
    ],
  },
]

export function DashboardLayout() {
  const { user } = useAuth()
  const { name, email } = accountLabel(user)
  const unread = useUnreadCount()
  return (
    <WorkspaceShell
      navLabel="Dashboard"
      menuLabel="Dashboard menu"
      home={{ to: paths.dashboard, label: 'Uniquest dashboard' }}
      accountDetail={email === name ? undefined : email}
      groups={groups(unread)}
      headerAction={
        <Link
          to={paths.dashboardNotifications}
          className="relative inline-flex size-10 items-center justify-center rounded-xl text-white hover:bg-white/10"
          aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        >
          <Bell className="size-5" aria-hidden="true" />
          {unread > 0 && (
            <span
              className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-primary-bright ring-2 ring-primary-deep"
              aria-hidden="true"
            />
          )}
        </Link>
      }
      extra={
        <>
          <CompareBar />
          <MobileTabBar />
        </>
      }
      mainClassName="max-lg:pb-28"
    >
      <Outlet />
    </WorkspaceShell>
  )
}
