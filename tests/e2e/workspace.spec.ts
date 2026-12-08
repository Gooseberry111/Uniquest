import { expect, test, type Page } from '@playwright/test'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Saved items, applications, dates and notifications through the real interface and
 * database rules, with the real programmes. The scholarship is made up for the test.
 */
const student = (n: number, name: string): TestUser => ({
  id: `00000000-0000-4000-8000-0000000000e${n}`,
  email: `${name.toLowerCase()}@example.org`,
  name: `${name} Mensah`,
  role: 'student',
})
const ESI = student(1, 'Esi')
const KOFI = student(2, 'Kofi')
const YAW = student(3, 'Yaw')
const ADMIN: TestUser = { ...student(9, 'Ada'), role: 'admin' }

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([ESI, KOFI, YAW, ADMIN])
  await api.db.exec(`
    select set_config('request.jwt.claim.sub', '${ADMIN.id}', false),
           set_config('request.headers', '{"x-uniquest-context":"admin"}', false);
    select public.transition_record('universities', id, 'verified') from public.universities
      where verification_status = 'submitted';
    select public.transition_record('programmes', id, 'verified') from public.programmes;
    select set_config('request.jwt.claim.sub', '', false), set_config('request.headers', '{}', false);
    -- Deadlines relative to today, so these tests also pass next year.
    update public.programme_intakes set application_deadline = current_date + 60
      where programme_id = (select id from public.programmes where slug = 'kth-msc-computer-science');
    alter table public.scholarships disable trigger user;
    insert into public.scholarships
      (slug, name, provider_name, provider_type, funding_type, official_url, open_to_all_nationalities,
       application_deadline, verification_status, last_verified_at)
    values ('test-scholarship', 'Test Scholarship', 'Test Foundation', 'foundation', 'full',
            'https://example.org', true, current_date + 45, 'verified', now());
    alter table public.scholarships enable trigger user;`)
})
test.afterAll(async () => {
  await api?.stop()
})
test.beforeEach(async ({ context }) => {
  await api.attach(context)
  // Desktop and mobile share the database.
  await api.db.exec(`
    delete from public.application_plans; delete from public.deadlines; delete from public.notifications;
    delete from public.saved_programmes; delete from public.saved_universities;
    delete from public.saved_scholarships; delete from public.notification_preferences;`)
})

async function logIn(page: Page, user: TestUser) {
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
}
async function open(page: Page, user: TestUser, path: string) {
  await page.goto(`/login?next=${encodeURIComponent(path)}`)
  await logIn(page, user)
}
const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)

test('a guest saves something, logs in, and finds it in the dashboard', async ({ page }) => {
  test.slow()
  await page.goto('/programmes/kth-msc-computer-science')
  await page.getByRole('link', { name: /^Save MSc Computer Science/ }).click()
  await logIn(page, ESI)
  // Back on the programme, and saved without clicking again.
  await expect(page).toHaveURL(/\/programmes\/kth-msc-computer-science$/)
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
  await expect(page.getByText('Saved MSc Computer Science')).toBeVisible()

  // From cards: a programme, a university and a scholarship.
  await page.goto('/programmes?q=Data+Engineering')
  const heart = page.getByRole('button', { name: 'Save MSc Data Engineering and Analytics' })
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/universities/university-of-ghana')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
  await page.goto('/scholarships/test-scholarship')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('link', { name: 'View', exact: true }).click()

  // All of it is there, with filters and sorting.
  await expect(page).toHaveURL(/\/dashboard\/saved\?tab=scholarships$/)
  await expect(page.getByRole('link', { name: 'Test Scholarship' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'What you saved' })
  await tabs.getByRole('link', { name: /^Universities/ }).click()
  await expect(page.getByRole('link', { name: 'University of Ghana' })).toBeVisible()
  await tabs.getByRole('link', { name: /^Programmes/ }).click()
  const titles = page.getByRole('article').getByRole('heading')
  await expect(titles).toHaveText(['MSc Data Engineering and Analytics', 'MSc Computer Science'])
  await page.getByLabel('Sort by').selectOption({ label: 'Closing soonest' })
  await expect(titles).toHaveText(['MSc Computer Science', 'MSc Data Engineering and Analytics'])
  await page.getByLabel('Country').selectOption({ label: 'Germany' })
  await expect(titles).toHaveText(['MSc Data Engineering and Analytics'])
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Save MSc Data Engineering and Analytics' }).click()
  await expect(page.getByText('Nothing fits these filters')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(titles).toHaveText(['MSc Computer Science'])

  // The overview shows what was saved and when it closes.
  await page.goto('/dashboard')
  await expect(page.getByRole('region', { name: 'Recently saved' })).toContainText(
    'University of Ghana',
  )
  await expect(page.getByRole('region', { name: 'Saved scholarships' })).toContainText('Closes')
  await expect(page.getByRole('region', { name: 'Coming up' })).toContainText(
    'Saved programme closes',
  )
  await noSidewaysScroll(page)
})

test('a student tracks an application from the first document to the answer', async ({ page }) => {
  test.slow()
  await open(page, KOFI, '/programmes/kth-msc-computer-science')
  await page.getByRole('link', { name: 'Track application' }).click()
  await expect(page.getByRole('heading', { name: 'Add an application' })).toBeVisible()
  // The intake on record is filled in.
  await expect(page.getByLabel('Intake')).toContainText('apply by')
  await expect(page.getByText('From our records.')).toBeVisible()
  await page.getByRole('button', { name: 'Start tracking' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'MSc Computer Science' })).toBeVisible()
  await expect(page.getByText(/^Apply by .*, in 60 days$/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Official page/ })).toHaveAttribute('href', /kth\.se/)

  // Documents
  const documents = page.getByRole('region', { name: 'Documents' })
  await documents.getByRole('button', { name: 'Transcript of records' }).click()
  await documents.getByLabel('New document').fill('Course descriptions')
  await documents.getByRole('button', { name: 'Add', exact: true }).click()
  await documents.getByRole('checkbox', { name: 'Transcript of records' }).check()
  await expect(documents.getByText('1 of 2 documents ready')).toBeVisible()
  const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  await documents.getByLabel('Prepare Course descriptions by').fill(soon)
  await documents.getByLabel('New document').focus()
  await expect(documents.getByText(/in [456] days/)).toBeVisible()

  // Dates and notes
  const dates = page.getByRole('region', { name: 'Important dates' })
  await dates.getByRole('button', { name: 'Add a date' }).click()
  await dates.getByRole('button', { name: 'Add date' }).click()
  await expect(dates.getByText('Choose a date')).toBeVisible()
  await dates.getByLabel('Date', { exact: true }).fill(soon)
  await dates.getByLabel(/^Name/).fill('Online interview')
  await dates.getByRole('button', { name: 'Choose for this one' }).click()
  await dates.getByRole('button', { name: '7 days before' }).click()
  await expect(dates.getByText('30 and 1 days before.')).toBeVisible()
  await dates.getByRole('button', { name: 'Add date' }).click()
  await expect(dates.getByText('Interview or assessment, MSc Computer Science')).toBeVisible()
  const notes = page.getByRole('region', { name: 'Notes' })
  await notes.getByLabel('Notes').fill('Ask about the thesis.')
  await notes.getByRole('button', { name: 'Save notes' }).click()
  await expect(notes.getByText('Saved', { exact: true })).toBeVisible()

  // Another deadline than the one on record.
  const schedule = page.getByRole('region', { name: 'Start and deadline' })
  await schedule.getByLabel(/^Application deadline/).fill(soon)
  await expect(schedule.getByText(/^Our records say/)).toBeVisible()
  await schedule.getByRole('button', { name: 'Save dates' }).click()
  await expect(page.getByText(/^Apply by .*, in [456] days$/)).toBeVisible()
  await noSidewaysScroll(page)

  // It is all still there, and in the other lists.
  await page.reload()
  await expect(notes.getByLabel('Notes')).toHaveValue('Ask about the thesis.')
  await page.goto('/dashboard/applications?view=dates')
  const coming = page.getByRole('region', { name: 'Coming up' })
  await expect(coming.getByRole('listitem')).toHaveCount(3)
  await coming.getByRole('button', { name: 'Mark Online interview as done' }).click()
  await expect(page.getByRole('region', { name: 'Done' })).toContainText('Online interview')
  await noSidewaysScroll(page)

  await page.goto('/dashboard/applications')
  await expect(page.getByRole('region', { name: /^To do/ })).toContainText('1 of 2 documents')
  await page.getByLabel('Status of MSc Computer Science').selectOption({ label: 'Submitted' })
  await expect(page.getByRole('region', { name: /^Sent/ })).toContainText('MSc Computer Science')
  await noSidewaysScroll(page)

  // From the catalogue the same application opens again, and can be deleted.
  await page.goto('/programmes/kth-msc-computer-science')
  await page.getByRole('link', { name: 'View application' }).click()
  page.on('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Delete application' }).click()
  await expect(page.getByText('No applications yet')).toBeVisible()
})

test('a student adds a programme that is not on Uniquest', async ({ page }) => {
  await open(page, YAW, '/dashboard/applications')
  await page.getByRole('link', { name: 'Add an application' }).click()
  await page.getByRole('button', { name: 'Enter it yourself' }).click()
  await page.getByLabel('Official page').fill('not a page')
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByText('Enter the programme')).toBeVisible()
  await expect(page.getByText(/^Enter a web address/)).toBeVisible()
  await page.getByLabel('Programme', { exact: true }).fill('MA History')
  await page.getByLabel('University', { exact: true }).fill('University of Somewhere')
  await page.getByLabel('Official page').fill('www.example.edu/history')
  await page.getByLabel(/^Start month/).selectOption({ label: 'September' })
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'MA History' })).toBeVisible()
  await expect(page.getByText('University of Somewhere, starts September')).toBeVisible()
  await expect(page.getByRole('link', { name: /Official page/ })).toHaveAttribute(
    'href',
    'https://www.example.edu/history',
  )
})

test('reminders arrive, can be managed, and emails can be stopped', async ({ page }) => {
  test.slow()
  // As if these had been added a while ago.
  await api.db.exec(`
    insert into public.application_plans (user_id, programme_title, university_name, deadline, created_at)
      values ('${YAW.id}', 'MA History', 'University of Somewhere', current_date + 7, now() - interval '40 days');
    insert into public.deadlines (user_id, kind, title, due_on, created_at)
      values ('${YAW.id}', 'english_test', 'IELTS in Accra', current_date + 20, now() - interval '40 days');
    update public.platform_settings set value = '{"enabled": true, "from": "Uniquest <hello@example.org>", "site_url": "https://example.org"}'
      where key = 'notification_emails';`)
  await open(page, YAW, '/dashboard/notifications')
  const list = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: /^Remove:/ }) })
  await expect(list).toHaveCount(2)
  await expect(page.getByText('2 new')).toBeVisible()
  await expect(list.filter({ hasText: 'Apply by' })).toContainText(
    'MA History, University of Somewhere',
  )
  await expect(page.getByRole('region', { name: 'Next reminders' })).toContainText('IELTS in Accra')
  await noSidewaysScroll(page)

  // Opening one marks it as read.
  await page.getByRole('link', { name: /Apply by/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'MA History' })).toBeVisible()
  await page.goto('/dashboard/notifications')
  await expect(page.getByText('1 new')).toBeVisible()
  await page.getByRole('button', { name: 'Mark all as read' }).click()
  await expect(page.getByText('All read')).toBeVisible()
  await page.getByRole('button', { name: /^Remove: IELTS/ }).click()
  await expect(list).toHaveCount(1)
  await page.reload()
  await expect(list).toHaveCount(1)

  // Choices
  const choices = page.getByRole('region', { name: 'Your choices' })
  await choices.getByRole('button', { name: '30 days before' }).click()
  await choices.getByRole('checkbox', { name: 'Saved programmes' }).uncheck()
  await choices.getByRole('checkbox', { name: 'Email me my reminders' }).check()
  await choices.getByRole('button', { name: 'Save choices' }).click()
  await expect(choices.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(choices.getByText('7 and 1 days before.')).toBeVisible()
  await expect(choices.getByRole('checkbox', { name: 'Saved programmes' })).not.toBeChecked()
  await expect(choices.getByRole('checkbox', { name: 'Email me my reminders' })).toBeChecked()

  // The link in an email works without an account.
  const { rows } = await api.db.query<{ email_token: string }>(
    `select email_token from public.notification_preferences where user_id = $1`,
    [YAW.id],
  )
  await page.goto('/unsubscribe')
  await expect(page.getByText('This link is incomplete')).toBeVisible()
  await page.goto(`/unsubscribe?token=${rows[0]!.email_token}`)
  await page.getByRole('button', { name: 'Stop the emails' }).click()
  await expect(page.getByRole('heading', { name: /any more reminder emails/ })).toBeVisible()
  await page.goto('/dashboard/notifications')
  await expect(choices.getByRole('checkbox', { name: 'Email me my reminders' })).not.toBeChecked()
})
