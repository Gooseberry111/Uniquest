import { expect, test } from '@playwright/test'

test.describe('Public site', () => {
  test('homepage renders the hero with no horizontal overflow', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 1, name: /find where you belong/i }),
    ).toBeVisible()
    await expect(page.getByRole('searchbox')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('guest can search from the hero', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('searchbox').fill('Data Science')
    await page.getByRole('searchbox').press('Enter')
    await expect(page).toHaveURL(/\/universities\?q=Data\+Science$/)
  })

  test('primary navigation works on every viewport', async ({ page, isMobile }) => {
    await page.goto('/')
    if (isMobile) {
      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await menu.getByRole('link', { name: 'Scholarships' }).click()
      await expect(menu).toBeHidden()
    } else {
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'Scholarships' })
        .click()
    }
    await expect(page).toHaveURL(/\/scholarships$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fund your studies')
  })

  test('deep links work (SPA fallback) and unknown URLs show 404', async ({ page }) => {
    await page.goto('/cost-calculator')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Study cost calculator')
    await page.goto('/this-does-not-exist')
    await expect(page.getByText(/couldn’t find that page/i)).toBeVisible()
  })

  test('discovery filters update the URL', async ({ page, isMobile }) => {
    await page.goto('/universities')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Universities worldwide' }),
    ).toBeVisible()
    if (isMobile) {
      await page.getByRole('button', { name: /^Filters/ }).click()
      await page
        .getByRole('dialog', { name: 'Filters' })
        .getByRole('button', { name: 'Master’s' })
        .click()
      await page.getByRole('button', { name: 'Apply filters' }).click()
    } else {
      await page
        .getByRole('complementary', { name: 'Filters' })
        .getByRole('button', { name: 'Master’s' })
        .click()
    }
    await expect(page).toHaveURL(/\/universities\?level=master$/)
    await expect(page.getByRole('button', { name: 'Remove filter Master’s' })).toBeVisible()
  })

  test('country guides are reachable from the homepage', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'View all countries' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Where will you study?' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: /Germany/ }).first()).toBeVisible()
  })

  test('skip link moves focus to main content', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard-only check')
    await page.goto('/')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await skip.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })
})
