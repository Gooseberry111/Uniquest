import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { paths } from '@/routes/paths'
import { PLACEHOLDER_ROUTES } from '@/routes/placeholders'
import { renderRoute } from '../helpers/render'

vi.mock('@/services/catalog', async () => (await import('../helpers/catalog-mock')).catalogMock)

/** Every route listed in section 27 of the product spec. */
const SPEC_ROUTES = [
  '/',
  '/universities',
  '/universities/example-slug',
  '/programmes',
  '/programmes/example-slug',
  '/countries',
  '/countries/example-slug',
  '/scholarships',
  '/scholarships/example-slug',
  '/compare',
  '/cost-calculator',
  '/find-my-university',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/auth/callback',
]

/** Student and staff routes: registered, and closed to anyone who is not signed in. */
const PROTECTED_ROUTES = [
  '/welcome',
  '/dashboard',
  '/dashboard/profile',
  '/dashboard/matches',
  '/dashboard/saved',
  '/dashboard/applications',
  '/dashboard/financial-plans',
  '/dashboard/notifications',
  '/dashboard/settings',
  '/admin',
  '/admin/universities',
  '/admin/programmes',
  '/admin/scholarships',
  '/admin/verification',
  '/admin/users',
  '/admin/editors',
  '/admin/reports',
  '/admin/settings',
]

describe('routing', () => {
  it('renders the homepage hero, search and quick-access links', async () => {
    renderRoute('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: /find where you belong/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('search', { name: 'Search universities' })).toBeInTheDocument()
    for (const name of [
      /Explore\s*Top Universities/,
      /Compare\s*Your Options/,
      /Find Scholarships\s*& Funding/,
      /Plan Your\s*Budget/,
    ]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument()
    }
  })

  it('header has the Explore menu and links to real routes', async () => {
    renderRoute('/')
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('button', { name: /Explore/ })).toBeInTheDocument()
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.getAttribute('href')),
    ).toEqual([paths.compare, paths.scholarships, paths.costCalculator])
  })

  it('hero search sends text, degree level and country to /universities', async () => {
    const router = renderRoute('/')
    const form = await screen.findByRole('search', { name: 'Search universities' })
    await userEvent.type(within(form).getByRole('searchbox'), 'Computer Science')
    await userEvent.selectOptions(within(form).getByLabelText('Degree level'), 'master')
    await userEvent.selectOptions(within(form).getByLabelText('Preferred country'), 'germany')
    await userEvent.click(within(form).getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/universities'))
    expect(router.state.location.search).toBe('?q=Computer+Science&level=master&country=germany')
  })

  it.each(SPEC_ROUTES)('registers %s (no 404)', async (url) => {
    renderRoute(url)
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.queryByText(/couldn’t find that page/i)).not.toBeInTheDocument()
  })

  it.each(PROTECTED_ROUTES)(
    '%s sends guests to log in and remembers where they were going',
    async (url) => {
      const router = renderRoute(url)
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Log in to Uniquest' }),
      ).toBeInTheDocument()
      expect(new URLSearchParams(router.state.location.search).get('next')).toBe(url)
    },
  )

  it('every placeholder route is part of the spec', () => {
    const specPatterns = SPEC_ROUTES.map((r) => r.replace('example-slug', ':slug'))
    for (const route of PLACEHOLDER_ROUTES) expect(specPatterns).toContain(route.path)
  })

  it('shows the 404 page for unknown URLs and unknown records, inside the layout', async () => {
    renderRoute('/definitely-not-a-page')
    expect(
      await screen.findByRole('heading', { level: 1, name: /couldn’t find that page/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('shows the 404 page for a university slug that does not exist', async () => {
    renderRoute('/universities/no-such-university')
    expect(
      await screen.findByRole('heading', { level: 1, name: /couldn’t find that page/i }),
    ).toBeInTheDocument()
  })

  it('opens the mobile menu as an accessible dialog', async () => {
    renderRoute('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(within(dialog).getByRole('link', { name: /Get Started/ })).toHaveAttribute(
      'href',
      paths.register,
    )
    expect(within(dialog).getByRole('link', { name: 'Universities' })).toHaveAttribute(
      'href',
      paths.universities,
    )
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
