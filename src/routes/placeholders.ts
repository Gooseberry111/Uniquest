import { Bell, ClipboardList, Heart, type LucideIcon } from 'lucide-react'
import { paths } from './paths'

export interface PlaceholderRoute {
  path: string
  title: string
  description: string
  icon: LucideIcon
}

/** Student areas that arrive in later phases, shown inside the dashboard. */
export const DASHBOARD_LATER: readonly PlaceholderRoute[] = [
  {
    path: paths.dashboardSaved,
    title: 'Saved',
    description: 'Universities, programmes and scholarships you have saved.',
    icon: Heart,
  },
  {
    path: paths.dashboardApplications,
    title: 'Applications',
    description: 'Track every application from planning to offer.',
    icon: ClipboardList,
  },
  {
    path: paths.dashboardNotifications,
    title: 'Notifications',
    description: 'Deadline reminders and important updates.',
    icon: Bell,
  },
]
