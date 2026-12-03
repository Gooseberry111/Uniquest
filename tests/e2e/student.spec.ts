import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Student accounts through the real interface and database rules. Spec section
 * 25, journeys 4 and 5: a student registers and completes an academic profile.
 */
const ADMIN: TestUser = {
  id: '00000000-0000-4000-8000-0000000000a1',
  email: 'admin@example.org',
  name: 'Ada Admin',
  role: 'admin',
}
const NEW_PASSWORD = 'Harbour2027light'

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

async function register(page: Page, email: string) {
  await page.goto('/register')
  await page.getByLabel('Full name').fill('Nana Mensah')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
}

async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
}

const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)

test('a student registers, confirms, sets up a profile and finds it again', async ({
  page,
  isMobile,
}) => {
  test.slow()
  const email = `nana-${isMobile ? 'm' : 'd'}@example.org`

  // Weak passwords are caught before anything is sent.
  await page.goto('/register')
  await page.getByLabel('Password', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Enter your name')).toBeVisible()
  await expect(page.getByText('Your password doesn’t meet the rules yet')).toBeVisible()

  await register(page, email)

  // Logging in before confirming explains why, and offers the email again.
  await page.goto('/login')
  await logIn(page, email, NEW_PASSWORD)
  await expect(page.getByText('Please confirm your email address first')).toBeVisible()
  await page.getByRole('button', { name: 'Send the email again' }).click()
  await expect(page.getByText('Sent. Check your inbox')).toBeVisible()

  // The emailed link signs in and starts setup.
  await page.goto(api.lastEmail(email).link)
  await expect(page).toHaveURL(/\/welcome$/)
  await expect(page.getByRole('heading', { name: 'What do you want to study?' })).toBeVisible()
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Choose the degree you want to study')).toBeVisible()
  await page.getByLabel(/^Degree you want/).selectOption({ label: 'Master’s' })
  await page.getByLabel('Start month').selectOption({ label: 'September' })
  await page.getByLabel('Start year').selectOption({ index: 2 })
  await page.getByRole('button', { name: 'Data Science' }).click()
  await page.getByRole('button', { name: 'Ghana' }).click()
  await page.getByRole('button', { name: 'Canada' }).click()
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Save and continue' }).click()

  // A grade is checked against its own scale.
  await expect(page.getByRole('heading', { name: 'What have you studied so far?' })).toBeVisible()
  await page.getByLabel(/^Highest qualification/).selectOption('bachelor')
  await page.getByLabel(/^Year you finished/).fill('2025')
  await page.getByLabel('How your grade is measured').selectOption('gpa_4')
  await page.getByRole('textbox', { name: 'Your grade' }).fill('4.2')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Enter a number between 0 and 4')).toBeVisible()
  await page.getByLabel('How your grade is measured').selectOption('gpa_5')
  await expect(page.getByRole('textbox', { name: 'Your grade' })).toHaveValue('')
  await page.getByRole('textbox', { name: 'Your grade' }).fill('4,2')
  await page.getByRole('button', { name: 'Save and continue' }).click()

  await page.getByLabel(/^Your English/).selectOption('taken')
  await page.getByLabel(/^Overall score/).fill('7.5')
  await page.getByRole('button', { name: 'Save and continue' }).click()

  // Money is understood the way people write it.
  await expect(page.getByRole('heading', { name: 'What can you spend?' })).toBeVisible()
  await page.getByLabel('Nationality').selectOption('GH')
  await page.getByLabel('Do you need a scholarship?').selectOption('preferred')
  await page.getByLabel('Currency').selectOption('USD')
  await page.getByLabel('Most you can pay for tuition per year').fill('12,500')
  await page.getByLabel('Total budget per year').fill('9000')
  await page.getByRole('button', { name: 'Save and finish' }).click()
  await expect(page.getByText(/can’t be lower than your tuition budget/)).toBeVisible()
  await page.getByLabel('Total budget per year').fill('20 000')
  await page.getByRole('button', { name: 'Save and finish' }).click()

  await expect(page.getByRole('heading', { name: 'Hello, Nana' })).toBeVisible()
  await expect(page.getByText('Your profile is complete')).toBeVisible()
  await noSidewaysScroll(page)

  // Goals become ready-made searches.
  await page.getByRole('link', { name: /^Master’s programmes/ }).click()
  await expect(page).toHaveURL(/\/programmes\?level=master&subject=data-science&country=/)

  // Everything is still there after a fresh load.
  await page.goto('/dashboard/profile')
  await expect(page.getByRole('textbox', { name: 'Your grade' })).toHaveValue('4.2')
  await expect(page.getByLabel(/^Degree you want/)).not.toHaveValue('')
  await expect(page.getByLabel('Currency')).toHaveValue('USD')
  await expect(page.getByLabel('Total budget per year')).toHaveValue('20000')
  await expect(page.getByRole('button', { name: 'Ghana' })).toHaveAttribute('aria-pressed', 'true')
  await noSidewaysScroll(page)
  if (isMobile) {
    await page
      .getByRole('navigation', { name: 'Quick navigation' })
      .getByRole('link', { name: 'Home' })
      .click()
    await expect(page.getByRole('heading', { name: 'Hello, Nana' })).toBeVisible()
  }
})

test('every setup step can be skipped', async ({ page, isMobile }) => {
  const email = `skip-${isMobile ? 'm' : 'd'}@example.org`
  await register(page, email)
  await page.goto(api.lastEmail(email).link)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Skip and finish' }).click()
  await expect(page.getByRole('img', { name: 'Profile 0% complete' })).toBeVisible()
})

test('a forgotten password is reset through the email link', async ({
  page,
  browser,
  isMobile,
}) => {
  test.slow()
  const email = `reset-${isMobile ? 'm' : 'd'}@example.org`
  await register(page, email)
  await page.goto(api.lastEmail(email).link)
  await expect(page).toHaveURL(/\/welcome$/)
  await page.evaluate(() => localStorage.clear())

  // Unknown addresses get exactly the same answer.
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill('nobody@example.org')
  await page.getByRole('button', { name: 'Send the link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await page.getByRole('button', { name: 'Try another email' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  const { link } = api.lastEmail(email)

  // Someone else's browser cannot use the link, even while signed in there.
  const other = await browser.newContext({ baseURL: new URL(link).origin })
  await api.attach(other)
  const stranger = await other.newPage()
  await stranger.goto('/login')
  await logIn(stranger, ADMIN.email, PASSWORD)
  await expect(stranger.getByRole('heading', { name: 'Hello, Ada' })).toBeVisible()
  await stranger.goto(link)
  await expect(stranger.getByRole('heading', { name: 'That link didn’t work' })).toBeVisible()
  await stranger.goto('/reset-password')
  await expect(stranger).toHaveURL(/\/dashboard\/settings$/)
  await other.close()

  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible()
  await page.getByLabel('New password').fill('Seaside2028wind')
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  // The link is spent, and the new password works.
  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'That link didn’t work' })).toBeVisible()
  await page.evaluate(() => localStorage.clear())
  await page.goto('/login')
  await logIn(page, email, NEW_PASSWORD)
  await expect(page.getByRole('alert')).toContainText('don’t match an account')
  await logIn(page, email, 'Seaside2028wind')
  await expect(page).toHaveURL(/\/dashboard$/)
})

test('settings: name, password, data download and deletion', async ({ page, isMobile }) => {
  test.slow()
  const email = `settings-${isMobile ? 'm' : 'd'}@example.org`
  await register(page, email)
  await page.goto(api.lastEmail(email).link)
  await expect(page).toHaveURL(/\/welcome$/)
  await page.goto('/dashboard/settings')
  await noSidewaysScroll(page)

  await page.getByLabel('Full name').fill('Nana Ama Mensah')
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(page.getByText('Name saved.')).toBeVisible()

  await page.getByLabel('Current password').fill('WrongPassword1')
  await page.getByLabel('New password').fill('Seaside2028wind')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('That isn’t your current password.')).toBeVisible()
  await page.getByLabel('Current password').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('Password changed.')).toBeVisible()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download my data' }).click()
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8')) as {
    account: { email: string; fullName: string }
  }
  expect(file.account).toMatchObject({ email, fullName: 'Nana Ama Mensah' })

  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.getByLabel('Your password').fill('Seaside2028wind')
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /find where/i })).toBeVisible()
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login/)
  await logIn(page, email, 'Seaside2028wind')
  await expect(page.getByRole('alert')).toContainText('don’t match an account')
})
