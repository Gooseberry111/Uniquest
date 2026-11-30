import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router'
import { PublicLayout } from '@/components/layout/PublicLayout'
import {
  RootErrorBoundary,
  RouteErrorBoundary,
  RouteFallback,
} from '@/components/layout/RouteBoundaries'
import { ComingSoonPage } from '@/pages/ComingSoonPage'
import NotFoundPage from '@/pages/NotFoundPage'
import HomePage from '@/pages/public/HomePage'
import { paths } from './paths'
import { PLACEHOLDER_ROUTES } from './placeholders'

/** Lazy-load a page module's default export as the route component. */
function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default })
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
          ...PLACEHOLDER_ROUTES.map(({ path, ...page }): RouteObject => ({
            path,
            element: <ComingSoonPage {...page} />,
          })),
          ...devOnlyRoutes,
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
]
