import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Phase 8 administration through the real interface and the real database
 * rules: access levels, staff activity, data quality, settings, living costs
 * and CSV import and export.
 */
const id = (n: number) => `00000000-0000-4000-8000-00000000001${n}`
const STUDENT: TestUser = {
  id: id(1),
  email: 'sam@example.org',
  name: 'Sam Student',
  role: 'student',
}
const EDITOR: TestUser = {
  id: id(2),
  email: 'eden@example.org',
  name: 'Eden Editor',
  role: 'editor',
}
const ADMIN: TestUser = { id: id(3), email: 'ada@example.org', name: 'Ada Admin', role: 'admin' }

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([STUDENT, EDITOR, ADMIN])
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
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[?]/g, '\\?')}$`))
}

async function noSidewaysScroll(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
}

test('administrators give access and see it in the staff activity', async ({ page }) => {
  await signIn(page, ADMIN, '/admin/users')
  await expect(page.getByRole('heading', { name: 'Users', level: 1 })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '3 accounts' })).toBeVisible()
  // Nobody can change their own access.
  await expect(page.getByLabel(`Access for ${ADMIN.email}`)).toHaveCount(0)
  await noSidewaysScroll(page)

  await page.getByLabel('Search accounts').fill('sam@')
  await expect(page.getByRole('status').filter({ hasText: '1 account' })).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByLabel(`Access for ${STUDENT.email}`).selectOption('editor')
  await expect(page.getByText('Sam Student now has Editor access.')).toBeVisible()
  await expect(page.getByLabel(`Access for ${STUDENT.email}`)).toHaveValue('editor')

  // Declining the question changes nothing.
  page.once('dialog', (d) => void d.dismiss())
  await page.getByLabel(`Access for ${STUDENT.email}`).selectOption('admin')
  await expect(page.getByLabel(`Access for ${STUDENT.email}`)).toHaveValue('editor')

  await page.goto('/admin/staff')
  const staff = page.getByRole('region', { name: 'Staff' })
  await expect(staff.getByRole('heading', { name: 'Sam Student' })).toBeVisible()
  await expect(staff.getByRole('heading', { name: 'Eden Editor' })).toBeVisible()
  const log = page.getByRole('list', { name: 'Changes' })
  await expect(log.getByText('Sam Student: editor')).toBeVisible()
  await expect(log.getByText('Ada Admin').first()).toBeVisible()
  await staff.getByRole('button', { name: 'Activity of Eden Editor' }).click()
  await expect(page.getByLabel('Person')).toHaveValue(EDITOR.id)
  await expect(page.getByText('Nothing has changed here yet.')).toBeVisible()
  await noSidewaysScroll(page)
})

test('editors see data quality, and administrator pages explain themselves', async ({
  page,
  isMobile,
}) => {
  await signIn(page, EDITOR, '/admin/reports')
  await expect(page.getByRole('heading', { name: 'Data quality', level: 1 })).toBeVisible()
  await expect(page.getByText('Countries without living costs')).toBeVisible()
  const coverage = page.getByRole('region', { name: 'Coverage by country' })
  await expect(coverage.getByRole('rowheader', { name: /^Germany/ })).toBeVisible()
  await expect(coverage.getByRole('rowheader', { name: /^Ghana/ })).toBeVisible()
  await noSidewaysScroll(page)

  if (!isMobile) {
    const nav = page.getByRole('navigation', { name: 'Administration' })
    await expect(nav.getByRole('link', { name: 'Data quality' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Settings' })).toHaveCount(0)
  }
  await page.goto('/admin/settings')
  await expect(page.getByRole('heading', { name: 'Settings is for administrators' })).toBeVisible()
})

test('settings are checked before they are saved', async ({ page }) => {
  await signIn(page, ADMIN, '/admin/settings')
  const weights = page.getByRole('region', { name: 'Match score' })
  await weights.getByLabel('Academic fit').fill('50')
  await expect(weights.getByText('Total 120 of 100')).toBeVisible()
  await weights.getByRole('button', { name: 'Save' }).click()
  await expect(weights.getByRole('alert')).toHaveText(
    'The weights add up to 120. They must add up to 100.',
  )
  await weights.getByLabel('Money').fill('10')
  await weights.getByRole('button', { name: 'Save' }).click()
  await expect(weights.getByText('Saved', { exact: true })).toBeVisible()
  await expect(weights.getByText(/^Last changed/)).toBeVisible()

  const emails = page.getByRole('region', { name: 'Reminder emails' })
  await expect(emails.getByText('Resend API key in the vault:')).toBeVisible()
  await emails.getByText('Send reminder emails').click()
  await emails.getByRole('button', { name: 'Save' }).click()
  await expect(emails.getByRole('alert')).toHaveText(
    'Fill in the sender and the site address before turning emails on.',
  )
  // What only the database checks is explained in the same place.
  await emails.getByLabel('Sender').fill('not an address')
  await emails.getByLabel('Site address').fill('https://uniquest.example')
  await emails.getByRole('button', { name: 'Save' }).click()
  await expect(emails.getByRole('alert')).toHaveText(
    'Write the sender as name@domain or Name <name@domain>',
  )

  const age = page.getByRole('region', { name: 'Verification' })
  await age.getByRole('spinbutton').fill('200')
  await age.getByRole('button', { name: 'Save' }).click()
  await expect(age.getByText('Saved', { exact: true })).toBeVisible()
  await noSidewaysScroll(page)
})

test('living costs: add, change and delete a figure', async ({ page, isMobile }) => {
  await signIn(page, ADMIN, '/admin/living-costs')
  await page.getByLabel('Country').selectOption({ label: 'Ghana' })
  const costs = page.getByRole('region', { name: 'Living costs in Ghana' })
  await costs.getByRole('button', { name: 'Add a figure' }).click()
  await costs.getByRole('button', { name: 'Add figure' }).click()
  await expect(costs.getByText('Please fix the highlighted fields.')).toBeVisible()

  await costs.getByLabel(/^What it covers/).selectOption('other')
  await costs.getByLabel(/^From, per month/).fill('150')
  await costs.getByLabel(/^To, per month/).fill('100')
  await costs.getByLabel(/^Currency/).selectOption('EUR')
  await costs.getByLabel(/^Year of the figures/).fill('2031')
  await costs.getByRole('button', { name: 'Add a new source' }).click()
  await costs.getByLabel(/^Source name/).fill(`Ghana costs ${isMobile ? 'm' : 'd'}`)
  await costs.getByLabel(/^Official web address/).fill('https://costs.example.org/ghana')
  await costs.getByRole('button', { name: 'Save source' }).click()
  await costs.getByRole('button', { name: 'Add figure' }).click()
  await expect(costs.getByText('Must be at least the “from” amount')).toBeVisible()
  await costs.getByLabel(/^To, per month/).fill('200')
  await costs.getByRole('button', { name: 'Add figure' }).click()
  await expect(page.getByText('Figure added.')).toBeVisible()
  await expect(costs.getByText(/€150 to €200\s+a month/)).toBeVisible()
  await noSidewaysScroll(page)

  await costs.getByRole('button', { name: 'Edit Other, whole country, 2031' }).click()
  await costs.getByLabel(/^To, per month/).fill('250')
  await costs.getByRole('button', { name: 'Save figure' }).click()
  await expect(costs.getByText(/€150 to €250\s+a month/)).toBeVisible()

  page.once('dialog', (d) => void d.accept())
  await costs.getByRole('button', { name: 'Delete Other, whole country, 2031' }).click()
  await expect(page.getByText('Figure deleted.')).toBeVisible()
  await expect(costs.getByText(/€150 to €250/)).toHaveCount(0)
})

test('a CSV file becomes drafts, and a list exports to CSV', async ({ page }) => {
  await signIn(page, EDITOR, '/admin/import?kind=universities')
  await expect(page.getByRole('heading', { name: 'Import from CSV' })).toBeVisible()
  const file = [
    'Official name,Institution type,Country,Official website,Official source URL',
    'Coastline University,Public,Ghana,https://coastline.example.org,https://coastline.example.org/about',
    'Lost University,Public,Atlantis,,https://lost.example.org',
    'coastline university,Public,Ghana,,https://coastline.example.org/about',
  ].join('\n')
  await page.getByLabel('CSV file of universities').setInputFiles({
    name: 'universities.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(file),
  })
  const preview = page.getByRole('region', { name: '3. Check and import' })
  await expect(preview.getByText('Country: “Atlantis” was not found')).toBeVisible()
  await preview.getByRole('tab', { name: 'Every row' }).click()
  await expect(preview.getByText('Already on Uniquest, or earlier in this file.')).toBeVisible()
  await noSidewaysScroll(page)

  await preview.getByRole('button', { name: 'Import 1 draft university' }).click()
  const result = page.getByRole('region', { name: 'Import finished' })
  await expect(result.getByText('1 draft university created.')).toBeVisible()
  await result.getByRole('link', { name: 'Review the drafts' }).click()
  await expect(page).toHaveURL(/\/admin\/universities\?status=draft$/)
  await expect(page.getByRole('link', { name: /Coastline University/ })).toBeVisible()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const csv = await readFile((await (await download).path())!, 'utf8')
  expect(csv.startsWith('﻿Official name,Short name,URL slug')).toBe(true)
  expect(csv).toContain('Coastline University,,coastline-university,Public')
  expect(csv).toContain('https://coastline.example.org/about,coastline.example.org,draft')

  // Importing the same file again finds the new record.
  await page.goto('/admin/import?kind=universities')
  await page.getByLabel('CSV file of universities').setInputFiles({
    name: 'universities.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(file),
  })
  await page.getByRole('tab', { name: 'Every row' }).click()
  await expect(page.getByText('Duplicate', { exact: true })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Nothing to import' })).toBeDisabled()
})
