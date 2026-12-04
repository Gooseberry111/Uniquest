import { expect, test, type Page } from '@playwright/test'
import { loadSqlFixture } from '../helpers/pglite'
import { FakeSupabase, PASSWORD, type TestUser } from './support/fake-supabase'

/**
 * Matching through the real interface, rules and database. Spec section 25,
 * journey 6: a student receives university recommendations. The catalogue is
 * fictional and exists only in this test.
 */
const student = (n: number, name: string): TestUser => ({
  id: `00000000-0000-4000-8000-0000000000b${n}`,
  email: `${name.toLowerCase()}@example.org`,
  name: `${name} Test`,
  role: 'student',
})
const SAVER = { desktop: student(1, 'Sefa'), mobile: student(2, 'Sade') }
const CHATTER = { desktop: student(3, 'Chidi'), mobile: student(4, 'Chika') }

let api: FakeSupabase

test.beforeAll(async () => {
  test.setTimeout(90_000)
  api = await FakeSupabase.start([SAVER.desktop, SAVER.mobile, CHATTER.desktop, CHATTER.mobile])
  await loadSqlFixture(api.db, 'catalogue-sample.sql')
  await loadSqlFixture(api.db, 'matching-sample.sql')
  await api.db.exec(
    `update public.platform_settings
     set value = '{"enabled": true, "per_minute": 5, "per_student_per_day": 5, "total_per_day": 100}'
     where key = 'assistant'`,
  )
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

async function logIn(page: Page, user: TestUser, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

async function answerGoals(page: Page) {
  await page.getByLabel(/^Degree you want/).selectOption({ label: 'Master’s' })
  await page.getByRole('button', { name: 'Data Science' }).click()
  await page.getByRole('button', { name: 'Germany' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'What have you studied so far?' })).toBeVisible()
}

test('a guest answers the questions and gets explained matches', async ({ page }) => {
  test.slow()
  await page.goto('/find-my-university')
  await expect(
    page.getByRole('link', { name: 'Log in to use the assistant', exact: true }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Choose the degree you want to study')).toBeVisible()
  await answerGoals(page)
  await noSidewaysScroll(page)

  await page.getByLabel(/^Highest qualification/).selectOption('bachelor')
  await page.getByLabel('How your grade is measured').selectOption('cgpa_10')
  await page.getByRole('textbox', { name: 'Your grade' }).fill('8.1')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/^Your English/).selectOption('taken')
  await page.getByLabel(/^Overall score/).fill('7')
  await page.getByLabel('Lowest section score').fill('6.5')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Nationality').selectOption('NG')
  await page.getByLabel('Currency').selectOption('USD')
  await page.getByLabel('Most you can pay for tuition per year').fill('12,000')
  await page.getByRole('button', { name: 'See my matches' }).click()

  // The programme publishes no minimum out of 10, so nothing is claimed.
  const card = page.getByRole('article', { name: 'MSc Data Science' })
  await expect(card.getByText('Insufficient information')).toBeVisible()
  await expect(card.getByText('Within budget')).toBeVisible()
  await expect(card.getByText(/Tuition is about US\$6,4\d\d a year/)).toBeVisible()
  await noSidewaysScroll(page)

  // With a grade in a system it does publish, the answer is clear.
  await page.getByRole('link', { name: /8\.1 \(CGPA out of 10\)/ }).click()
  await page.getByLabel('How your grade is measured').selectOption('gpa_5')
  await page.getByRole('textbox', { name: 'Your grade' }).fill('4.2')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Go to my matches' }).click()
  await expect(
    page.getByRole('region', { name: 'Strong matches' }).getByRole('article'),
  ).toHaveCount(1)
  await expect(card.getByText('Meets requirements', { exact: true })).toBeVisible()
  await expect(card.getByRole('img', { name: '100% preference match' })).toBeVisible()
  await card.getByRole('button', { name: 'Why this result' }).click()
  await expect(
    card.getByText('The minimum is 3.5 (GPA or CGPA out of 5.0). Yours is 4.2'),
  ).toBeVisible()
  await expect(card.getByText('Germany is on your list.')).toBeVisible()
  await expect(card.getByRole('link', { name: 'Test Excellence Award', exact: true })).toBeVisible()
  await noSidewaysScroll(page)

  // Little is on record for the other one, and the page says so.
  const other = page.getByRole('article', { name: 'MSc Software Engineering' })
  await expect(other.getByText('Insufficient information')).toBeVisible()
  await expect(page.getByRole('article', { name: 'MSc Hidden Draft' })).toHaveCount(0)
  await expect(page.getByRole('article', { name: 'LLM Law' })).toHaveCount(0)

  // Answers survive a reload, and the results lead to the programme.
  await page.reload()
  await expect(card.getByText('Meets requirements', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'create a free account', exact: true })).toBeVisible()
  await card.getByRole('link', { name: 'MSc Data Science', exact: true }).click()
  await expect(page).toHaveURL(/\/programmes\/msc-ds-a$/)
  await expect(page.getByText('Minimum 3.5 (GPA or CGPA out of 5.0)')).toBeVisible()
})

test('without programmes to compare, it says so and shows universities', async ({ page }) => {
  await page.goto('/find-my-university?view=results')
  await expect(page).toHaveURL(/view=goals/)
  await page.getByLabel(/^Degree you want/).selectOption({ label: 'PhD' })
  await page.getByRole('button', { name: 'Germany' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Go to my matches' }).click()
  await expect(page.getByRole('heading', { name: 'No programmes to compare yet' })).toBeVisible()
  const section = page.getByRole('region', { name: 'Universities in your countries' })
  await expect(section.getByRole('link', { name: 'Test University A', exact: true })).toBeVisible()
  await expect(section.getByText('Test College B')).toHaveCount(0)
  await noSidewaysScroll(page)
})

test('a student keeps searches and answers', async ({ page, isMobile }) => {
  test.slow()
  await page.goto('/find-my-university?view=goals')
  await answerGoals(page)
  await page.getByRole('button', { name: 'Go to my matches' }).click()
  await expect(page.getByText('Compared 2 programmes.')).toBeVisible()

  // Guest answers come along through the login.
  await page.getByRole('main').getByRole('link', { name: 'Log in', exact: true }).click()
  const user = isMobile ? SAVER.mobile : SAVER.desktop
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page).toHaveURL(/view=results/)
  await page.getByRole('button', { name: 'Save answers to my profile' }).click()
  await expect(page.getByRole('button', { name: 'Save answers to my profile' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Save this search' }).click()
  await page.getByRole('link', { name: 'Open My matches', exact: true }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'My matches' })).toBeVisible()
  await expect(page.getByRole('article', { name: 'MSc Data Science' })).toBeVisible()
  await noSidewaysScroll(page)
  const saved = page.getByRole('link', { name: /Master’s, Data Science, Germany/ })
  await saved.click()
  await expect(page.getByText(/The results below use today’s records/)).toBeVisible()
  await expect(page.getByRole('article', { name: 'MSc Data Science' })).toBeVisible()
  await expect(page.getByText('New since you saved')).toHaveCount(0)

  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Recommended for you' })).toBeVisible()
  await noSidewaysScroll(page)

  page.on('dialog', (d) => void d.accept())
  await page.goto('/dashboard/matches')
  await page.getByRole('button', { name: /^Delete Master’s/ }).click()
  await expect(saved).toHaveCount(0)
})

test('the assistant turns sentences into searches', async ({ page, isMobile }) => {
  test.slow()
  const base = {
    intent: 'match',
    degreeLevel: 'master',
    subjects: ['data-science'],
    qualification: 'bachelor',
    grade: '4.2',
    sort: 'best',
  }
  api.understand = ({ newMessage }) =>
    newMessage.includes('out of 5')
      ? { ...base, gradingScale: 'gpa_5' }
      : newMessage.includes('compare')
        ? { intent: 'compare', universityNames: ['Test University A', 'Hogwarts'] }
        : base

  await logIn(page, isMobile ? CHATTER.mobile : CHATTER.desktop, '/find-my-university')
  await page.getByRole('link', { name: 'Open the assistant', exact: true }).click()
  const box = page.getByLabel('Your message')
  await box.fill('I have a 4.2 GPA and want a master’s in data science')
  await box.press('Enter')

  // It asks instead of guessing the scale.
  await expect(page.getByText('What is your 4.2 out of?', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'It’s out of 5.0' }).click()
  const answer = page.getByRole('list', { name: 'Conversation' }).locator('> li').last()
  await expect(answer.getByText('4.2 (GPA or CGPA out of 5.0)')).toBeVisible()
  await expect(answer.getByRole('article', { name: 'MSc Data Science' })).toBeVisible()
  await expect(page.getByText('3 messages left today.', { exact: false })).toBeVisible()
  await noSidewaysScroll(page)

  await box.fill('compare Test University A and Hogwarts')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText(/Hogwarts isn’t published on Uniquest yet/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Comparison' })).toContainText('Test University A')
  await noSidewaysScroll(page)

  // Limits are explained, and the message is kept for another try.
  for (const n of [4, 5]) {
    await box.fill(`Message ${n}, out of 5`)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(
      page.getByText(n === 4 ? '1 message left today.' : '0 messages left today.'),
    ).toBeVisible()
  }
  await box.fill('One more')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('alert')).toContainText('Wait a minute')
  await expect(box).toHaveValue('One more')

  // The full results open with the same answers.
  await page.getByRole('button', { name: 'See all results and reasons' }).last().click()
  await expect(page).toHaveURL(/view=results/)
  await expect(page.getByRole('link', { name: /4\.2 \(GPA or CGPA out of 5\.0\)/ })).toBeVisible()
})
