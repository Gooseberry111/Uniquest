import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Phase 9 production readiness, across the whole site:
 *   - every page passes the automated WCAG 2.2 AA checks (axe), signed out and in;
 *   - nothing scrolls sideways from a small phone to a wide screen;
 *   - the site runs under the Content Security Policy it is deployed with;
 *   - an unexpected error reaches the administrators' error list.
 */
const STUDENT: TestUser = {
  id: '00000000-0000-4000-8000-0000000000e1',
  email: 'sena@example.org',
  name: 'Sena Student',
  role: 'student',
}
const ADMIN: TestUser = {
  id: '00000000-0000-4000-8000-0000000000e2',
  email: 'abena@example.org',
  name: 'Abena Admin',
  role: 'admin',
}

let api: FakeSupabase
let publicPages: string[]
let universityId: string

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([STUDENT, ADMIN])
  await api.db.exec(`
    select set_config('request.jwt.claim.sub', '${ADMIN.id}', false),
           set_config('request.headers', '{"x-uniquest-context":"admin"}', false);
    select public.transition_record('universities', id, 'verified') from public.universities
      where verification_status = 'submitted';
    select public.transition_record('programmes', id, 'verified') from public.programmes
      where verification_status = 'submitted';
    select public.transition_record('scholarships', id, 'verified') from public.scholarships
      where verification_status = 'submitted';
    select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '{}', false);`)
  const slug = async (sql: string) => (await api.db.query<{ v: string }>(sql)).rows[0]!.v
  universityId = await slug(`select id::text as v from public.universities order by name limit 1`)
  publicPages = [
    '/',
    '/universities',
    `/universities/${await slug(`select slug as v from public.universities where verification_status = 'verified' order by name limit 1`)}`,
    '/programmes',
    `/programmes/${await slug(`select slug as v from public.programmes where verification_status = 'verified' order by title limit 1`)}`,
    '/countries',
    `/countries/${await slug(`select slug as v from public.countries where is_published order by name limit 1`)}`,
    '/scholarships',
    `/scholarships/${await slug(`select slug as v from public.scholarships where verification_status = 'verified' order by name limit 1`)}`,
    '/compare',
    '/cost-calculator',
    '/find-my-university',
    '/privacy',
    '/login',
    '/register',
    '/forgot-password',
    '/no-such-page',
  ]
})
test.afterAll(async () => {
  await api?.stop()
})
test.beforeEach(async ({ context }) => {
  await api.attach(context)
})

const STUDENT_PAGES = [
  '/dashboard',
  '/dashboard/profile',
  '/dashboard/matches',
  '/dashboard/saved',
  '/dashboard/applications',
  '/dashboard/applications/new',
  '/dashboard/financial-plans',
  '/dashboard/notifications',
  '/dashboard/settings',
]
const ADMIN_PAGES = () => [
  '/admin',
  '/admin/universities',
  `/admin/universities/${universityId}`,
  '/admin/programmes',
  '/admin/scholarships',
  '/admin/verification',
  '/admin/users',
  '/admin/staff',
  '/admin/reports',
  '/admin/settings',
  '/admin/living-costs',
  '/admin/import',
  '/admin/errors',
]

async function logIn(page: Page, user: TestUser) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

/** Opens a page and waits until its data has arrived and nothing is still loading. */
async function visit(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(page.locator('.animate-pulse, .animate-spin')).toHaveCount(0)
}

async function accessibilityProblems(page: Page, pages: readonly string[]) {
  const problems: string[] = []
  for (const path of pages) {
    await visit(page, path)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    for (const v of violations)
      problems.push(
        `${path}: ${v.id} (${v.impact}) ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(' '))
          .join(' | ')}`,
      )
  }
  return problems
}

test.describe('accessibility', () => {
  test('public pages pass the automated checks', async ({ page }) => {
    test.setTimeout(180_000)
    expect(await accessibilityProblems(page, publicPages)).toEqual([])
  })

  test('student pages pass the automated checks', async ({ page }) => {
    test.setTimeout(180_000)
    await logIn(page, STUDENT)
    expect(await accessibilityProblems(page, STUDENT_PAGES)).toEqual([])
  })

  test('administration pages pass the automated checks', async ({ page }) => {
    test.setTimeout(180_000)
    await logIn(page, ADMIN)
    expect(await accessibilityProblems(page, ADMIN_PAGES())).toEqual([])
  })
})

test('no page scrolls sideways, from a small phone to a wide screen', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Covers every width from the desktop project.')
  test.setTimeout(300_000)
  const wide: string[] = []
  const check = async (pages: readonly string[]) => {
    for (const width of [320, 375, 414, 768, 1024, 1280, 1536]) {
      await page.setViewportSize({ width, height: 900 })
      for (const path of pages) {
        await visit(page, path)
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
        if (extra > 0) wide.push(`${path} at ${width}px: ${extra}px too wide`)
      }
    }
  }
  await check(publicPages)
  await logIn(page, ADMIN)
  await check([...STUDENT_PAGES.slice(0, 3), ...ADMIN_PAGES()])
  expect(wide).toEqual([])
})

test('the site runs under its Content Security Policy', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The policy is the same on every device.')
  test.setTimeout(120_000)
  const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[]
  }
  const all = config.headers.find((h) => h.source === '/(.*)')!.headers
  const header = (key: string) => all.find((h) => h.key === key)?.value
  for (const key of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
  ])
    expect(header(key), key).toBeTruthy()
  // The tests talk to a stand-in for Supabase at its own address.
  const policy = header('Content-Security-Policy')!
    .replace('https://*.supabase.co', 'http://supabase.test')
    .replace('; upgrade-insecure-requests', '')
  expect(policy).toContain("script-src 'self'")
  expect(policy).toContain("frame-ancestors 'none'")

  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': policy },
    })
  })
  const blocked: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) blocked.push(m.text())
  })
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(`Content Security Policy blocked ${e.blockedURI} (${e.violatedDirective})`),
    ),
  )
  for (const path of [...publicPages.slice(0, 6), '/find-my-university', '/cost-calculator'])
    await visit(page, path)
  await logIn(page, ADMIN)
  for (const path of ['/dashboard', '/admin', '/admin/reports']) await visit(page, path)
  expect(blocked).toEqual([])
})

test('an unexpected error reaches the administrators, who mark it fixed', async ({
  page,
  isMobile,
}) => {
  const fault = `Planted fault on ${isMobile ? 'mobile' : 'desktop'}`
  await visit(page, '/universities?q=secret')
  await page.evaluate((message) => {
    setTimeout(() => {
      throw new Error(message)
    })
  }, fault)
  await expect
    .poll(async () =>
      (
        await api.db.query<{ path: string }>(
          `select path from public.client_errors where message = $1`,
          [fault],
        )
      ).rows.map((r) => r.path),
    )
    .toEqual(['/universities'])

  await logIn(page, ADMIN)
  await visit(page, '/admin/errors')
  const list = page.getByRole('list', { name: 'Open errors' })
  await expect(list.getByText(fault, { exact: true })).toBeVisible()
  await list.getByRole('button', { name: `Mark fixed: ${fault}` }).click()
  await expect(page.getByText('Marked fixed. It reopens if it happens again.')).toBeVisible()
  await page.getByRole('tab', { name: 'Fixed' }).click()
  await expect(
    page.getByRole('list', { name: 'Fixed errors' }).getByText(fault, { exact: true }),
  ).toBeVisible()
})
