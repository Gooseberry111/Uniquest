import {
  BarChart3,
  BookOpen,
  Bug,
  Building2,
  FileCheck2,
  HandCoins,
  LayoutDashboard,
  Settings,
  Upload,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'
import { Outlet } from 'react-router'
import { WorkspaceShell } from '@/components/layout/WorkspaceShell'
import { useVerificationQueue } from '@/features/admin/queries'
import { hasRole, useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

const ROLE_LABEL = { admin: 'Admin', reviewer: 'Reviewer', editor: 'Editor' } as const

export function AdminLayout() {
  const { roles } = useAuth()
  const { data: queue } = useVerificationQueue()
  const admin = hasRole(roles, 'admin')
  const topRole = (['admin', 'reviewer', 'editor'] as const).find((r) => hasRole(roles, r))

  return (
    <WorkspaceShell
      navLabel="Administration"
      menuLabel="Admin menu"
      home={{ to: paths.admin, label: 'Uniquest administration' }}
      accountDetail={topRole && ROLE_LABEL[topRole]}
      groups={[
        {
          title: 'Catalogue',
          items: [
            { label: 'Overview', to: paths.admin, icon: LayoutDashboard, end: true },
            { label: 'Universities', to: paths.adminUniversities, icon: Building2 },
            { label: 'Programmes', to: paths.adminProgrammes, icon: BookOpen },
            { label: 'Scholarships', to: paths.adminScholarships, icon: HandCoins },
            {
              label: 'Verification',
              to: paths.adminVerification,
              icon: FileCheck2,
              count: hasRole(roles, 'reviewer') ? queue?.length : undefined,
            },
            ...(admin ? [{ label: 'Living costs', to: paths.adminLivingCosts, icon: Wallet }] : []),
            { label: 'Import', to: paths.adminImport, icon: Upload },
          ],
        },
        {
          title: 'Platform',
          items: [
            { label: 'Data quality', to: paths.adminReports, icon: BarChart3 },
            ...(admin
              ? [
                  { label: 'Users', to: paths.adminUsers, icon: Users },
                  { label: 'Staff', to: paths.adminStaff, icon: UserCog },
                  { label: 'Errors', to: paths.adminErrors, icon: Bug },
                  { label: 'Settings', to: paths.adminSettings, icon: Settings },
                ]
              : []),
          ],
        },
      ]}
    >
      <Outlet />
    </WorkspaceShell>
  )
}
