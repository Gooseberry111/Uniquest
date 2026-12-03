import { RequireAuth } from '@/components/auth/RequireAuth'
import { DashboardLayout } from '@/components/student/DashboardLayout'

/** Entry point of the student area: sign-in check, then the dashboard layout. */
export default function DashboardRoot() {
  return (
    <RequireAuth>
      <DashboardLayout />
    </RequireAuth>
  )
}
