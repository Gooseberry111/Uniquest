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
import { Outlet } from 'react-router'
import { CompareBar } from '@/components/comparison/CompareBar'
import { WorkspaceShell } from '@/components/layout/WorkspaceShell'
import { MobileTabBar } from '@/components/navigation/MobileTabBar'
import { accountLabel, useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

const GROUPS = [
  {
    title: 'Your search',
    items: [
      { label: 'Overview', to: paths.dashboard, icon: LayoutDashboard, end: true },
      { label: 'My matches', to: paths.dashboardMatches, icon: Target },
      { label: 'Saved', to: paths.dashboardSaved, icon: Heart, later: true },
      { label: 'Applications', to: paths.dashboardApplications, icon: ClipboardList, later: true },
      { label: 'Financial plans', to: paths.dashboardFinancialPlans, icon: Wallet },
    ],
  },
  {
    title: 'Your account',
    items: [
      { label: 'Profile', to: paths.dashboardProfile, icon: User },
      { label: 'Notifications', to: paths.dashboardNotifications, icon: Bell, later: true },
      { label: 'Settings', to: paths.dashboardSettings, icon: Settings },
    ],
  },
]

export function DashboardLayout() {
  const { user } = useAuth()
  const { name, email } = accountLabel(user)
  return (
    <WorkspaceShell
      navLabel="Dashboard"
      menuLabel="Dashboard menu"
      home={{ to: paths.dashboard, label: 'Your dashboard' }}
      accountDetail={email === name ? undefined : email}
      groups={GROUPS}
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
