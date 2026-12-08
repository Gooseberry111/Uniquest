import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router'
import { isStaleBuildError, reloadForNewVersion } from '@/lib/monitoring'
import { PublicLayout } from '@/components/layout/PublicLayout'
import {
  RootErrorBoundary,
  RouteErrorBoundary,
  RouteFallback,
} from '@/components/layout/RouteBoundaries'
import NotFoundPage from '@/pages/NotFoundPage'
import HomePage from '@/pages/public/HomePage'
import { paths } from './paths'

/**
 * Lazy-load a page module's default export as the route component. If a new
 * release replaced the page's file while the tab was open, load the new release.
 */
function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return async () => {
    try {
      return { Component: (await load()).default }
    } catch (error) {
      if (isStaleBuildError(error) && reloadForNewVersion())
        return new Promise<never>(() => undefined)
      throw error
    }
  }
}

const devOnlyRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: paths.designSystem, lazy: lazyPage(() => import('@/pages/dev/DesignSystemPage')) }]
  : []

export const routes: RouteObject[] = [
  {
    Component: PublicLayout,
    ErrorBoundary: RootErrorBoundary,
    HydrateFallback: RouteFallback,
    children: [
      {
        // Pathless boundary: page errors render inside the layout,
        // so header and footer stay usable.
        ErrorBoundary: RouteErrorBoundary,
        children: [
          { index: true, Component: HomePage },
          // Public discovery (Phase 2), code-split per page.
          {
            path: paths.universities,
            lazy: lazyPage(() => import('@/pages/public/UniversitiesPage')),
          },
          {
            path: '/universities/:slug',
            lazy: lazyPage(() => import('@/pages/public/UniversityPage')),
          },
          { path: paths.programmes, lazy: lazyPage(() => import('@/pages/public/ProgrammesPage')) },
          {
            path: '/programmes/:slug',
            lazy: lazyPage(() => import('@/pages/public/ProgrammePage')),
          },
          { path: paths.countries, lazy: lazyPage(() => import('@/pages/public/CountriesPage')) },
          { path: '/countries/:slug', lazy: lazyPage(() => import('@/pages/public/CountryPage')) },
          {
            path: paths.scholarships,
            lazy: lazyPage(() => import('@/pages/public/ScholarshipsPage')),
          },
          {
            path: '/scholarships/:slug',
            lazy: lazyPage(() => import('@/pages/public/ScholarshipPage')),
          },
          {
            path: paths.findMyUniversity,
            lazy: lazyPage(() => import('@/pages/public/FindMyUniversityPage')),
          },
          {
            path: paths.unsubscribe,
            lazy: lazyPage(() => import('@/pages/public/UnsubscribePage')),
          },
          { path: paths.privacy, lazy: lazyPage(() => import('@/pages/public/PrivacyPage')) },
          // Accounts
          { path: paths.login, lazy: lazyPage(() => import('@/pages/auth/LoginPage')) },
          { path: paths.register, lazy: lazyPage(() => import('@/pages/auth/RegisterPage')) },
          {
            path: paths.forgotPassword,
            lazy: lazyPage(() => import('@/pages/auth/ForgotPasswordPage')),
          },
          {
            path: paths.resetPassword,
            lazy: lazyPage(() => import('@/pages/auth/ResetPasswordPage')),
          },
          {
            path: paths.authCallback,
            lazy: lazyPage(() => import('@/pages/auth/AuthCallbackPage')),
          },
          { path: paths.compare, lazy: lazyPage(() => import('@/pages/public/ComparePage')) },
          {
            path: paths.costCalculator,
            lazy: lazyPage(() => import('@/pages/public/CostCalculatorPage')),
          },
          ...devOnlyRoutes,
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
  {
    path: paths.welcome,
    lazy: lazyPage(() => import('@/pages/student/WelcomePage')),
    ErrorBoundary: RootErrorBoundary,
    HydrateFallback: RouteFallback,
  },
  {
    // Student area: signed-in people only. Each student's data is protected by
    // the database, which returns only the caller's own rows.
    path: paths.dashboard,
    lazy: lazyPage(() => import('@/pages/student/DashboardRoot')),
    ErrorBoundary: RootErrorBoundary,
    HydrateFallback: RouteFallback,
    children: [
      {
        ErrorBoundary: RouteErrorBoundary,
        children: [
          { index: true, lazy: lazyPage(() => import('@/pages/student/DashboardPage')) },
          {
            path: paths.dashboardMatches,
            lazy: lazyPage(() => import('@/pages/student/MatchesPage')),
          },
          {
            path: paths.dashboardFinancialPlans,
            lazy: lazyPage(() => import('@/pages/student/FinancialPlansPage')),
          },
          {
            path: paths.dashboardProfile,
            lazy: lazyPage(() => import('@/pages/student/ProfilePage')),
          },
          {
            path: paths.dashboardSettings,
            lazy: lazyPage(() => import('@/pages/student/SettingsPage')),
          },
          { path: paths.dashboardSaved, lazy: lazyPage(() => import('@/pages/student/SavedPage')) },
          {
            path: paths.dashboardApplications,
            lazy: lazyPage(() => import('@/pages/student/ApplicationsPage')),
          },
          {
            path: paths.dashboardApplication('new'),
            lazy: lazyPage(() => import('@/pages/student/NewApplicationPage')),
          },
          {
            path: `${paths.dashboardApplications}/:id`,
            lazy: lazyPage(() => import('@/pages/student/ApplicationPage')),
          },
          {
            path: paths.dashboardNotifications,
            lazy: lazyPage(() => import('@/pages/student/NotificationsPage')),
          },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
  {
    // Staff area: its own layout, loaded only when visited. Access is checked in
    // the interface by RequireRole and enforced by the database on every request.
    path: paths.admin,
    lazy: async () => ({ Component: (await import('@/pages/admin/AdminRoot')).default }),
    ErrorBoundary: RootErrorBoundary,
    HydrateFallback: RouteFallback,
    children: [
      {
        ErrorBoundary: RouteErrorBoundary,
        children: [
          { index: true, lazy: lazyPage(() => import('@/pages/admin/AdminOverviewPage')) },
          ...(['universities', 'programmes', 'scholarships'] as const).flatMap(
            (entity): RouteObject[] => [
              {
                path: entity,
                lazy: async () => {
                  const { RecordListPage } = await import('@/pages/admin/RecordListPage')
                  return { element: <RecordListPage key={entity} entity={entity} /> }
                },
              },
              {
                path: `${entity}/:id`,
                lazy: async () => {
                  const { RecordEditorPage } = await import('@/pages/admin/RecordEditorPage')
                  return { element: <RecordEditorPage key={entity} entity={entity} /> }
                },
              },
            ],
          ),
          {
            path: 'verification',
            lazy: lazyPage(() => import('@/pages/admin/VerificationQueuePage')),
          },
          { path: 'users', lazy: lazyPage(() => import('@/pages/admin/UsersPage')) },
          { path: 'staff', lazy: lazyPage(() => import('@/pages/admin/StaffPage')) },
          { path: 'reports', lazy: lazyPage(() => import('@/pages/admin/ReportsPage')) },
          { path: 'settings', lazy: lazyPage(() => import('@/pages/admin/SettingsPage')) },
          { path: 'errors', lazy: lazyPage(() => import('@/pages/admin/ErrorsPage')) },
          { path: 'living-costs', lazy: lazyPage(() => import('@/pages/admin/LivingCostsPage')) },
          { path: 'import', lazy: lazyPage(() => import('@/pages/admin/ImportPage')) },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
]
