import { expect, test, type Page } from '@playwright/test'
import { loadSqlFixture } from '../helpers/pglite'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Costs and comparison through the real interface, rules and database. Spec
 * section 25, journeys 8 and 9: a student compares universities and creates a
 * financial plan. The catalogue is fictional and exists only in this test.
 */
const student = (n: number, name: string): TestUser => ({
  id: `00000000-0000-4000-8000-0000000000c${n}`,
  email: `${name.toLowerCase()}@example.org`,
  name: `${name} Test`,
  role: 'student',
})
const PLANNER = { desktop: student(1, 'Pia'), mobile: student(2, 'Paul') }
const COMPARER = { desktop: student(3, 'Cora'), mobile: student(4, 'Cyril') }

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([
    PLANNER.desktop,
    PLANNER.mobile,
    COMPARER.desktop,
    COMPARER.mobile,
  ])
  await loadSqlFixture(api.db, 'catalogue-sample.sql')
  await loadSqlFixture(api.db, 'matching-sample.sql')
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

async function logIn(page: Page, user: TestUser) {
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

const total = (page: Page) => page.getByRole('region', { name: 'Estimated total per year' })

test('a guest works out costs, then keeps them as a plan', async ({ page, isMobile }) => {
  test.slow()
  await page.goto('/programmes/msc-ds-a')
  await page.getByRole('link', { name: 'Work out the cost' }).click()

  // Filled in from records: €6,000 tuition, €750 rent and €250 food a month.
  const tuition = page.getByRole('textbox', { name: 'Tuition' })
  await expect(tuition).toHaveValue('3000')
  await expect(page.getByLabel('Tuition: how often')).toHaveValue('semester')
  await expect(page.getByLabel('University', { exact: true })).toHaveValue('test-uni-a')
  await expect(page.getByRole('textbox', { name: 'Accommodation' })).toHaveValue('750')
  await expect(page.getByText(/On record: €600 to €900 a month \(this city, 2026\)/)).toBeVisible()
  await expect(total(page)).toContainText('€18,000')
  await expect(total(page)).toContainText('€36,000')
  await noSidewaysScroll(page)

  if (isMobile) {
    const bar = page.getByRole('link', { name: /€18,000 a year/ })
    await expect(bar).toBeInViewport()
    await bar.click()
    await expect(total(page)).toBeInViewport()
  }

  // Own figures, in another currency, with the rate and its source on show.
  await page.getByRole('textbox', { name: 'Visa and residence permit' }).fill('1,277.75')
  await page.getByLabel('Visa and residence permit: currency').selectOption('GHS')
  await expect(total(page)).toContainText('€100')
  await page.getByText('Every amount, original and converted').click()
  await expect(page.getByText('GHS 1,277.75 once')).toBeVisible()
  await expect(total(page)).toContainText(/1 GHS = 0\.078263 EUR, 3 Dec 2026\. Bank of Ghana/)
  await page.getByLabel('Show amounts in').selectOption('USD')
  await expect(total(page)).toContainText('US$19,489')
  await expect(total(page)).toContainText('Conversions are indicative')

  // Typing over a record is marked, and easy to undo.
  await tuition.fill('lots')
  await expect(page.getByText('Enter an amount, for example 1,250')).toBeVisible()
  await tuition.fill('2,500')
  await expect(page.getByText('Your figure').first()).toBeVisible()
  await page.getByRole('button', { name: 'Use the figure on record' }).click()
  await expect(tuition).toHaveValue('3000')

  // Logging in to save keeps everything.
  await total(page).getByRole('link', { name: 'Log in' }).click()
  await logIn(page, isMobile ? PLANNER.mobile : PLANNER.desktop)
  await expect(page.getByRole('textbox', { name: 'Visa and residence permit' })).toHaveValue(
    '1,277.75',
  )
  await page.getByLabel('Plan name').fill('Munich plan')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page).toHaveURL(/\?plan=/)
  await expect(page.getByText('Plan saved')).toBeVisible()
  await page.getByRole('textbox', { name: 'Food' }).fill('200')
  await expect(page.getByText('Plan saved')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Plan saved')).toBeVisible()

  await page.getByRole('link', { name: 'All my plans' }).click()
  const plan = page.getByRole('listitem').filter({ hasText: 'Munich plan' })
  // €17,400 a year and €34,900 in total, in dollars.
  await expect(plan).toContainText('US$18,839')
  await expect(plan).toContainText('US$37,786')
  await noSidewaysScroll(page)
  await plan.getByRole('link', { name: 'Open Munich plan' }).click()
  await expect(page.getByRole('textbox', { name: 'Food' })).toHaveValue('200')
  await expect(page.getByLabel('Show amounts in')).toHaveValue('USD')

  page.on('dialog', (d) => void d.accept())
  await page.goto('/dashboard/financial-plans')
  await page.getByRole('button', { name: 'Delete Munich plan' }).click()
  await expect(page.getByRole('heading', { name: 'No plans yet' })).toBeVisible()
})

test('costs can be worked out where nothing is on record', async ({ page }) => {
  await page.goto('/cost-calculator')
  await page.getByLabel('Country').selectOption('japan')
  await expect(page.getByText(/None published in this country yet/)).toBeVisible()
  await expect(total(page)).toContainText('No costs yet')
  // The country's own currency is ready to type in.
  await expect(page.getByLabel('Food: currency')).toHaveValue('JPY')
  await page.getByRole('textbox', { name: 'Food' }).fill('50 000')
  await page.getByLabel('Length in months').fill('6')
  await expect(total(page)).toContainText('JP¥300,000')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Food' })).toHaveValue('50 000')
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByRole('textbox', { name: 'Food' })).toHaveValue('')
})

test('programmes are compared side by side', async ({ page, isMobile }) => {
  test.slow()
  await page.goto('/programmes')
  await page.getByRole('button', { name: 'Compare MSc Data Science' }).click()
  const bar = page.getByRole('region', { name: 'Comparison' })
  await expect(bar).toContainText('1 programme to compare')
  await page.getByRole('button', { name: 'Compare MSc Software Engineering' }).click()
  await noSidewaysScroll(page)
  await bar.getByRole('link', { name: 'Compare' }).click()
  await expect(page).toHaveURL(/\?programme=msc-ds-a&programme=msc-se-b$/)

  const table = page.getByRole('region', { name: 'Programmes side by side' })
  const row = (name: string) =>
    table.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) })
  await expect(row('Tuition')).toContainText('€3,000 per semester')
  await expect(row('Tuition')).toContainText('€6,000 a year')
  await expect(row('Tuition')).toContainText('Not on record')
  await expect(row('Total per year (estimate)')).toContainText('€18,000')
  await expect(row('Entry requirements')).toContainText('minimum 3.5 (GPA or CGPA out of 5.0)')
  await expect(row('Scholarships')).toContainText('Test Excellence Award')
  // One price is unknown, so neither is called the lowest.
  await expect(table.getByText('Lowest')).toHaveCount(0)
  await noSidewaysScroll(page)

  // Add one by searching, take one out again.
  await page.getByLabel('Search for a programme').fill('law')
  await page.getByRole('button', { name: 'Add LLM Law' }).click()
  await expect(page).toHaveURL(/programme=llm-b$/)
  await table.getByRole('button', { name: 'Remove MSc Software Engineering' }).click()
  await expect(table.getByRole('columnheader', { name: /MSc Software/ })).toHaveCount(0)

  await page.getByRole('main').getByRole('link', { name: 'Log in' }).click()
  await logIn(page, isMobile ? COMPARER.mobile : COMPARER.desktop)
  await page.getByRole('button', { name: 'Save this comparison' }).click()
  await expect(page.getByText('Comparison saved')).toBeVisible()
  await page.goto('/compare?kind=programmes')
  await page.getByRole('link', { name: /MSc Data Science and LLM Law/ }).click()
  await expect(table.getByRole('button', { name: /^Remove / })).toHaveCount(2)
})

test('universities are compared, and answers add how each programme fits', async ({ page }) => {
  await page.goto('/compare?kind=universities')
  await page.getByRole('button', { name: 'Add Test University A' }).click()
  await page.getByRole('button', { name: 'Add Test College B' }).click()
  const table = page.getByRole('region', { name: 'Universities side by side' })
  await expect(table).toContainText('Munich, Germany')
  await expect(table).toContainText('3 programmes')
  await expect(table.getByText('Lowest')).toHaveCount(1)
  await page.getByLabel('Show amounts in').selectOption('USD')
  await expect(table).toContainText('US$6,496')
  await noSidewaysScroll(page)

  await page.goto('/compare?programme=msc-ds-a')
  await expect(page.getByRole('link', { name: 'Answer a few questions' })).toBeVisible()
  await page.goto('/find-my-university?view=goals')
  await page.getByLabel(/^Degree you want/).selectOption({ label: 'Master’s' })
  await page.getByRole('button', { name: 'Data Science' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.goto('/compare?programme=msc-ds-a')
  await expect(page.getByText('How it fits you')).toBeVisible()
  await expect(page.getByText('Insufficient information')).toBeVisible()
  await expect(page.getByText('100%')).toBeVisible()
})
