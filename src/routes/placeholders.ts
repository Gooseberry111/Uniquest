import {
  Bell,
  Calculator,
  ClipboardList,
  GitCompareArrows,
  Heart,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { paths } from './paths'

export interface PlaceholderRoute {
  path: string
  title: string
  description: string
  icon: LucideIcon
}

/**
 * Routes registered now but implemented in later phases. As each feature
 * ships, remove its entry here and add a real route in router.tsx.
 */
export const PLACEHOLDER_ROUTES: readonly PlaceholderRoute[] = [
  // Planning tools (Phases 5 and 6)
  {
    path: paths.compare,
    title: 'Compare universities',
    description:
      'Compare universities and programmes side by side on cost, requirements and deadlines.',
    icon: GitCompareArrows,
  },
  {
    path: paths.costCalculator,
    title: 'Study cost calculator',
    description: 'Estimate tuition and living costs, converted into the currency you choose.',
    icon: Calculator,
  },
  {
    path: paths.findMyUniversity,
    title: 'Find my university',
    description: 'Answer a few questions and get transparent, explained university matches.',
    icon: Target,
  },
]

/** Student areas that arrive in later phases, shown inside the dashboard. */
export const DASHBOARD_LATER: readonly PlaceholderRoute[] = [
  {
    path: paths.dashboardMatches,
    title: 'My matches',
    description: 'Universities and programmes matched to your profile.',
    icon: Target,
  },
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
    path: paths.dashboardFinancialPlans,
    title: 'Financial plans',
    description: 'Your saved study budgets and cost estimates.',
    icon: Wallet,
  },
  {
    path: paths.dashboardNotifications,
    title: 'Notifications',
    description: 'Deadline reminders and important updates.',
    icon: Bell,
  },
]
