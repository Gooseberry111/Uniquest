import {
  Bell,
  BookOpen,
  Building2,
  Calculator,
  ClipboardList,
  FileCheck2,
  GitCompareArrows,
  HandCoins,
  Heart,
  KeyRound,
  LayoutDashboard,
  LineChart,
  LogIn,
  Settings,
  ShieldCheck,
  Target,
  User,
  UserPlus,
  Users,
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
  // Authentication (Phase 4)
  {
    path: paths.login,
    title: 'Log in',
    description: 'Sign in to save universities, track applications and get personalised matches.',
    icon: LogIn,
  },
  {
    path: paths.register,
    title: 'Create your free account',
    description: 'Save your favourites, get personalised matches and plan your applications.',
    icon: UserPlus,
  },
  {
    path: paths.forgotPassword,
    title: 'Reset your password',
    description: 'We’ll email you a secure link to choose a new password.',
    icon: KeyRound,
  },
  {
    path: paths.resetPassword,
    title: 'Choose a new password',
    description: 'Set a new password for your Uniquest account.',
    icon: KeyRound,
  },
  // Student workspace (Phase 7)
  {
    path: paths.dashboard,
    title: 'Your dashboard',
    description: 'Your matches, saved items, applications and upcoming deadlines in one place.',
    icon: LayoutDashboard,
  },
  {
    path: paths.dashboardProfile,
    title: 'Academic profile',
    description: 'Your qualifications, preferences, budget and language scores.',
    icon: User,
  },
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
  {
    path: paths.dashboardSettings,
    title: 'Settings',
    description: 'Account, privacy and notification preferences.',
    icon: Settings,
  },
  // Administration (Phases 3 & 8)
  {
    path: paths.admin,
    title: 'Administration',
    description: 'Platform data, verification and operations.',
    icon: ShieldCheck,
  },
  {
    path: paths.adminUniversities,
    title: 'Manage universities',
    description: 'Create, edit and archive university records.',
    icon: Building2,
  },
  {
    path: paths.adminProgrammes,
    title: 'Manage programmes',
    description: 'Create, edit and archive programme records.',
    icon: BookOpen,
  },
  {
    path: paths.adminScholarships,
    title: 'Manage scholarships',
    description: 'Create, edit and archive scholarship records.',
    icon: HandCoins,
  },
  {
    path: paths.adminVerification,
    title: 'Verification queue',
    description: 'Review and verify submitted data.',
    icon: FileCheck2,
  },
  {
    path: paths.adminUsers,
    title: 'Users',
    description: 'Manage user accounts and roles.',
    icon: Users,
  },
  {
    path: paths.adminEditors,
    title: 'Editors',
    description: 'Manage data editors and reviewers.',
    icon: Users,
  },
  {
    path: paths.adminReports,
    title: 'Data quality reports',
    description: 'Outdated records, missing fields and verification coverage.',
    icon: LineChart,
  },
  {
    path: paths.adminSettings,
    title: 'Platform settings',
    description: 'Matching weights and platform configuration.',
    icon: Settings,
  },
]
