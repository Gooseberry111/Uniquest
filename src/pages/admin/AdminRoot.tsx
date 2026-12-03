import { AdminLayout } from '@/components/admin/AdminLayout'
import { RequireRole } from '@/components/admin/RequireStaff'

/** Entry point of the staff area: access check, then the admin layout. */
export default function AdminRoot() {
  return (
    <RequireRole role="editor">
      <AdminLayout />
    </RequireRole>
  )
}
