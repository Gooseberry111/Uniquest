import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/** The real collected records: published in bulk, then used as a visitor would. */
const ADMIN: TestUser = {
  id: '00000000-0000-4000-8000-0000000000d1',
  email: 'admin@example.org',
  name: 'Ada Admin',
  role: 'admin',
}

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([ADMIN])
})
test.afterAll(async () => {
  await api?.stop()
})
test.beforeEach(async ({ context }) => {
  await api.attach(context)
})

const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)

test('an administrator publishes the collected records, and students can use them', async ({
  page,
}) => {
  test.slow()
  await page.goto('/login?next=/admin/verification')
  await page.getByLabel('Email').fill(ADMIN.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()

  // One record first, then everything else.
  await expect(page.getByRole('button', { name: 'Publish selected (0)' })).toBeDisabled()
  await page.getByRole('button', { name: /^Programmes \d+/ }).click()
  await page.getByRole('checkbox', { name: 'Select MSc Data Engineering and Analytics' }).check()
  await expect(page.getByRole('button', { name: 'Publish selected (1)' })).toBeEnabled()
  await page.getByRole('button', { name: /^All \d+/ }).click()
  await page.getByRole('checkbox', { name: /^Select all \d+ shown/ }).check()
  await noSidewaysScroll(page)
  page.on('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /^Publish selected \(\d{3}\)/ }).click()
  await expect(page.getByText(/^\d{3} records published\.$/)).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Nothing waiting for review')).toBeVisible()

  // Discovery and comparison.
  await page.goto('/programmes?level=master&subject=data-science')
  await expect(
    page.getByRole('link', { name: 'MSc Data Engineering and Analytics', exact: true }),
  ).toBeVisible()
  await page.goto(
    '/compare?programme=tum-msc-data-engineering-analytics&programme=ucd-msc-data-computational-science',
  )
  const table = page.getByRole('region', { name: 'Programmes side by side' })
  await expect(table).toContainText('€6,000 per semester')
  await expect(table).toContainText('€28,280 per year')
  await expect(table.getByText('Lowest').first()).toBeVisible()
  await noSidewaysScroll(page)

  // One published total is used, until separate costs are entered.
  await page.goto('/cost-calculator?programme=tum-msc-data-engineering-analytics')
  const total = page.getByRole('region', { name: 'Estimated total per year' })
  await expect(page.getByRole('textbox', { name: 'Everything together' })).toHaveValue('1500')
  await expect(total).toContainText('€30,000')
  await page.getByRole('textbox', { name: 'Accommodation' }).fill('700')
  await expect(
    page.getByText('Not counted, because you entered separate costs below.'),
  ).toBeVisible()
  await expect(total).toContainText('€20,400')
  await noSidewaysScroll(page)

  // Scholarships: who may apply is said the short way, and the filter respects it.
  await page.goto('/scholarships?nationality=GH')
  await expect(page.getByRole('link', { name: /^Anders Wall/ })).toBeVisible()
  await page.goto('/scholarships/kth-scholarship')
  await expect(page.getByText('The full tuition fee', { exact: true }).first()).toBeVisible()
  await expect(
    page.getByText(
      'Open to people from outside the EU and the European Economic Area, except from:',
    ),
  ).toBeVisible()
  await noSidewaysScroll(page)

  // A country with figures for several cities shows each one on its own.
  await page.goto('/countries/germany')
  await expect(page.getByRole('heading', { name: 'Munich', exact: true })).toBeVisible()
  await expect(page.getByText('€992').first()).toBeVisible()
  await noSidewaysScroll(page)
})

test('real programmes are matched with a student’s answers', async ({ page }) => {
  test.slow()
  await page.goto('/find-my-university?view=goals')
  await page.getByLabel(/^Degree you want/).selectOption({ label: 'Master’s' })
  await page.getByRole('button', { name: 'Computing & IT' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/^Highest qualification/).selectOption('bachelor')
  await page.getByLabel('How your grade is measured').selectOption('uk_honours')
  await page.getByLabel('Your class').selectOption('upper_second')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/^Your English/).selectOption('taken')
  await page.getByLabel(/^Overall score/).fill('7')
  await page.getByLabel('Lowest section score').fill('6.5')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Nationality').selectOption('GH')
  await page.getByLabel('Currency').selectOption('USD')
  await page.getByLabel('Total budget per year').fill('60,000')
  await page.getByRole('button', { name: 'See my matches' }).click()

  // Show the whole list, so what is missing from it is really missing.
  const strong = page.getByRole('region', { name: 'Strong matches' })
  await strong.getByRole('button', { name: /^Show \d+ more/ }).click()
  const ucd = strong.getByRole('article', { name: 'MSc Data and Computational Science' })
  await expect(ucd.getByText('Potentially meets requirements')).toBeVisible()
  await ucd.getByRole('button', { name: 'Why this result' }).click()
  await expect(ucd.getByText('The degree must be in a highly quantitative subject.')).toBeVisible()
  // Cambridge asks for a first, so it is not among the strong matches.
  await expect(strong.getByText('MPhil in Advanced Computer Science')).toHaveCount(0)
  await noSidewaysScroll(page)
})
