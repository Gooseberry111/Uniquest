/**
 * Single source of truth for every URL in the app.
 * Never hard-code paths in components. Import from here.
 */
export const paths = {
  home: '/',

  // Public discovery
  universities: '/universities',
  university: (slug: string) => `/universities/${encodeURIComponent(slug)}`,
  programmes: '/programmes',
  programme: (slug: string) => `/programmes/${encodeURIComponent(slug)}`,
  countries: '/countries',
  country: (slug: string) => `/countries/${encodeURIComponent(slug)}`,
  scholarships: '/scholarships',
  scholarship: (slug: string) => `/scholarships/${encodeURIComponent(slug)}`,
  compare: '/compare',
  costCalculator: '/cost-calculator',
  findMyUniversity: '/find-my-university',
  privacy: '/privacy',
  /** Where the link in reminder emails lands. */
  unsubscribe: '/unsubscribe',

  // Authentication
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  /** Where links in our emails land. */
  authCallback: '/auth/callback',
  /** First-time profile setup. */
  welcome: '/welcome',

  // Student workspace
  dashboard: '/dashboard',
  dashboardProfile: '/dashboard/profile',
  dashboardMatches: '/dashboard/matches',
  dashboardSaved: '/dashboard/saved',
  dashboardApplications: '/dashboard/applications',
  dashboardDates: '/dashboard/applications?view=dates',
  dashboardApplication: (id: string) => `/dashboard/applications/${encodeURIComponent(id)}`,
  dashboardFinancialPlans: '/dashboard/financial-plans',
  dashboardNotifications: '/dashboard/notifications',
  dashboardSettings: '/dashboard/settings',

  // Administration
  admin: '/admin',
  adminUniversities: '/admin/universities',
  adminProgrammes: '/admin/programmes',
  adminScholarships: '/admin/scholarships',
  adminVerification: '/admin/verification',
  adminUsers: '/admin/users',
  adminStaff: '/admin/staff',
  adminReports: '/admin/reports',
  adminSettings: '/admin/settings',
  adminLivingCosts: '/admin/living-costs',
  adminImport: '/admin/import',
  adminErrors: '/admin/errors',

  // Development only
  designSystem: '/_design',
} as const

/** A part of the matching page: a group of questions, the results or the chat. */
export type FinderView = 'goals' | 'academic' | 'english' | 'budget' | 'results' | 'chat'
export const finderUrl = (view: FinderView) => `${paths.findMyUniversity}?view=${view}`
/** Log in first, then come back. */
export const loginThen = (next: string) =>
  `${paths.login}?${new URLSearchParams({ next }).toString()}`
export const finderLogin = (view: FinderView) => loginThen(finderUrl(view))

/** Start tracking an application, for one programme or still to be chosen. */
export const newApplicationUrl = (programme?: string) =>
  `${paths.dashboardApplication('new')}${programme ? `?${new URLSearchParams({ programme }).toString()}` : ''}`

/** The cost calculator, filled in for one place or opening a saved plan. */
export function calculatorUrl(
  start: Partial<Record<'plan' | 'programme' | 'university' | 'country', string>>,
): string {
  const query = new URLSearchParams(start).toString()
  return query ? `${paths.costCalculator}?${query}` : paths.costCalculator
}

/** A comparison as a link that can be shared. */
export function compareUrl(
  kind: 'programmes' | 'universities',
  slugs: readonly string[] = [],
): string {
  const key = kind === 'programmes' ? 'programme' : 'university'
  const query = new URLSearchParams(
    slugs.length ? slugs.map((s) => [key, s]) : kind === 'universities' ? [['kind', kind]] : [],
  ).toString()
  return query ? `${paths.compare}?${query}` : paths.compare
}

/** Build a search URL for the universities discovery page. */
export function universitiesSearchUrl(query: string): string {
  const q = query.trim()
  return q ? `${paths.universities}?${new URLSearchParams({ q }).toString()}` : paths.universities
}
