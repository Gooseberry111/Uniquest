import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Staff journeys through the real interface and the real database rules
 * (see support/fake-supabase.ts). Spec section 25, journey 11: an administrator
 * creates and verifies university data.
 */
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const STUDENT: TestUser = {
  id: id(1),
  email: 'student@example.org',
  name: 'Sam Student',
  role: 'student',
}
const EDITOR: TestUser = {
  id: id(2),
  email: 'editor@example.org',
  name: 'Eden Editor',
  role: 'editor',
}
const REVIEWER: TestUser = {
  id: id(3),
  email: 'reviewer@example.org',
  name: 'Robin Reviewer',
  role: 'reviewer',
}

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([STUDENT, EDITOR, REVIEWER])
})
test.afterAll(async () => {
  await api?.stop()
})
test.beforeEach(async ({ context }) => {
  await api.attach(context)
})

async function signIn(page: Page, user: TestUser, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${next}$`))
}

/** End the session as the app stores it, then sign in as someone else. */
async function switchTo(page: Page, user: TestUser, next: string) {
  await page.evaluate(() => localStorage.clear())
  await signIn(page, user, next)
}

test('guests are sent to log in, and a wrong password is explained', async ({ page }) => {
  await page.goto('/admin/universities')
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Funiversities$/)
  await page.getByLabel('Email').fill(EDITOR.email)
  await page.getByLabel('Password', { exact: true }).fill('wrong')
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('don’t match an account')
})

test('students cannot enter the admin area', async ({ page }) => {
  await signIn(page, STUDENT, '/admin')
  await expect(
    page.getByRole('heading', { name: 'You don’t have access to this area' }),
  ).toBeVisible()
})

test('staff see the starting dataset in the queue but not on the public site', async ({ page }) => {
  await signIn(page, REVIEWER, '/admin/verification')
  await expect(page.getByRole('link', { name: /^University of Ghana/ })).toBeVisible()
  await page.goto('/universities')
  await expect(page.getByText('No universities published yet')).toBeVisible()
})

test('a university goes from draft to published, through a rejection', async ({
  page,
  browser,
  isMobile,
}) => {
  test.slow()
  const name = `Northlight University ${isMobile ? 'Mobile' : 'Desktop'}`
  const slug = name.toLowerCase().replace(/ /g, '-')

  // The editor creates a draft.
  await signIn(page, EDITOR, '/admin/universities')
  await page.getByRole('link', { name: 'New university' }).click()
  await page.getByRole('button', { name: 'Create university' }).click()
  await expect(page.getByText('Official name is required')).toBeVisible()
  await page.getByLabel(/^Official name/).fill(name)
  await expect(page.getByLabel(/^URL slug/)).toHaveValue(slug)
  await page.getByLabel(/^Institution type/).selectOption('public')
  await page.getByLabel(/^Country/).selectOption({ label: 'Ghana' })
  await page.getByRole('button', { name: 'Add a city' }).click()
  await page.getByLabel('New city name').fill(`Tema ${isMobile ? 'M' : 'D'}`)
  await page.getByLabel('New city name').press('Enter')
  await expect(page.getByLabel('City', { exact: true })).not.toHaveValue('')
  await page.getByRole('button', { name: 'Add a new source' }).click()
  await page.getByLabel(/^Source name/).fill(`${name} website`)
  await page.getByLabel(/^Official web address/).fill(`https://${slug}.example.org`)
  await page.getByRole('button', { name: 'Save source' }).click()
  await expect(page.getByText(`${name} website`)).toBeVisible()
  await page.getByRole('button', { name: 'Create university' }).click()
  await expect(page).toHaveURL(/\/admin\/universities\/[0-9a-f-]{36}$/)
  const recordUrl = new URL(page.url()).pathname
  // Long source addresses must not stretch the form past the screen.
  await expect(page.getByText(`${name} website`)).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)

  // A campus, then an unsaved edit blocks submitting until it is saved.
  const campuses = page.locator('section', { has: page.getByRole('heading', { name: 'Campuses' }) })
  await campuses.getByRole('button', { name: 'Add' }).click()
  await campuses.getByLabel(/^Campus name/).fill('Harbour Campus')
  await campuses.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(campuses.getByText('Harbour Campus')).toBeVisible()
  await page.getByLabel('Description', { exact: true }).fill('First description.')
  await expect(page.getByRole('button', { name: 'Submit for review' })).toBeDisabled()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await expect(page.getByText('A reviewer needs to check this record.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Verify and publish' })).toBeHidden()
  await expect(page.getByLabel(/^Official name/)).toBeDisabled()

  // The reviewer returns it with a note.
  await switchTo(page, REVIEWER, recordUrl)
  await page.getByRole('button', { name: 'Reject' }).click()
  await expect(page.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  await page.getByLabel('Notes for the editor').fill('Please add the founding year')
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByText('Rejected', { exact: true }).first()).toBeVisible()

  // The editor reads the note, fixes it and resubmits.
  await switchTo(page, EDITOR, recordUrl)
  await expect(page.getByText('Please add the founding year').first()).toBeVisible()
  await page.getByLabel('Founded').fill('1961')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await expect(page.getByText('Submitted', { exact: true }).first()).toBeVisible()

  // The reviewer verifies; the history names who did what.
  await switchTo(page, REVIEWER, recordUrl)
  await page.getByRole('button', { name: 'Verify and publish' }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByRole('link', { name: /View public page/ })).toBeVisible()
  const history = page.getByRole('region', { name: 'History' })
  await expect(history.getByText(/Eden Editor/).first()).toBeVisible()
  await expect(history.getByText(/Robin Reviewer/).first()).toBeVisible()

  // A guest now finds it.
  const guest = await browser.newContext()
  await api.attach(guest)
  const visitor = await guest.newPage()
  await visitor.goto(`${new URL(page.url()).origin}/universities?q=${encodeURIComponent(name)}`)
  await visitor.getByRole('link', { name, exact: true }).click()
  await expect(visitor.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(visitor.getByText('1961')).toBeVisible()
  await guest.close()
})

test('programmes carry their fees and scholarships their nationalities', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'same code path as desktop')
  test.slow()
  await signIn(page, EDITOR, '/admin/programmes')
  await page.getByRole('link', { name: 'New programme' }).click()
  await page.getByLabel(/^Programme title/).fill('MSc Ocean Data')
  await page.getByLabel(/^University/).selectOption({ label: 'University of Ghana' })
  await page.getByLabel(/^Degree level/).selectOption({ label: 'Master’s' })
  await page.getByLabel(/^Study mode/).selectOption('full_time')
  await page.getByLabel('Languages of instruction').fill('English')
  await page.getByLabel('Languages of instruction').press('Enter')
  await page.getByRole('button', { name: 'Create programme' }).click()
  await expect(page).toHaveURL(/\/admin\/programmes\/[0-9a-f-]{36}$/)

  const fees = page.locator('section', { has: page.getByRole('heading', { name: 'Tuition fees' }) })
  await fees.getByRole('button', { name: 'Add' }).click()
  await fees.getByLabel(/^Student category/).selectOption('international')
  await fees.getByLabel(/^Amount/).fill('4200')
  await fees.getByLabel(/^Currency/).selectOption('USD')
  await fees.getByLabel(/^Billed/).selectOption('per_year')
  await fees.getByLabel(/^Academic year/).fill('2027')
  await fees.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(fees.getByText('Use the format 2026/27')).toBeVisible()
  await fees.getByLabel(/^Academic year/).fill('2027/28')
  await fees.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(fees.getByText('International · 2027/28')).toBeVisible()

  await page.goto('/admin/scholarships/new')
  await page.getByLabel(/^Scholarship name/).fill('Tide Award')
  await page.getByLabel(/^Provider \*|^Provider$|^Provider\*/).fill('Tide Foundation')
  await page.getByLabel(/^Provider type/).selectOption('foundation')
  await page.getByLabel(/^Funding type/).selectOption('partial')
  await page.getByLabel(/^Official application page/).fill('https://tide.example.org')
  await page.getByLabel(/^Amount(?! period)/).fill('1000')
  await page.getByRole('button', { name: 'Create scholarship' }).click()
  await expect(page.getByText('Choose the currency of the amount')).toBeVisible()
  await page.getByLabel(/^Currency/).selectOption('EUR')
  await page.getByRole('button', { name: 'Create scholarship' }).click()
  await expect(page).toHaveURL(/\/admin\/scholarships\/[0-9a-f-]{36}$/)
  const nations = page.locator('section', {
    has: page.getByRole('heading', { name: 'Eligible nationalities' }),
  })
  await nations.getByLabel('Search Eligible nationalities').fill('Nigeria')
  await nations.getByLabel('Nigeria', { exact: true }).check()
  await nations.getByRole('button', { name: 'Save eligible nationalities' }).click()
  await expect(nations.getByText('Saved')).toBeVisible()
})
