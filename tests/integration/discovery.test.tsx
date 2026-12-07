import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as catalog from '@/services/catalog'
import { CatalogError } from '@/services/errors'
import { page, programmeDetail, programmeSummary, universitySummary } from '../fixtures/catalog'
import { renderRoute } from '../helpers/render'

vi.mock('@/services/catalog', async () => (await import('../helpers/catalog-mock')).catalogMock)

// Restore every mocked service to its default (empty) implementation.
beforeEach(() => {
  vi.resetAllMocks()
})

describe('universities discovery', () => {
  it('renders result cards with honest tuition labels', async () => {
    vi.mocked(catalog.searchUniversities).mockResolvedValue(
      page([
        universitySummary(),
        universitySummary({
          id: 'u2',
          slug: 'second',
          name: 'Second Fixture College',
          minAnnualTuitionEur: null,
          hasScholarships: false,
        }),
      ]),
    )
    renderRoute('/universities')
    expect(await screen.findByRole('link', { name: 'Fixture University' })).toHaveAttribute(
      'href',
      '/universities/example-slug',
    )
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent('2 universities')
    expect(screen.getByText(/From €6,000/)).toBeInTheDocument()
    // Missing data is labelled, never guessed.
    expect(screen.getByText('Not on record')).toBeInTheDocument()
  })

  it('applies a filter to the URL and the query', async () => {
    const router = renderRoute('/universities')
    const filters = await screen.findByRole('complementary', { name: 'Filters' })
    const countries = within(filters).getByRole('region', { name: 'Country' })
    // 31 countries: the list is collapsed and Germany sits behind "Show more".
    expect(within(countries).queryByRole('checkbox', { name: /Germany/ })).not.toBeInTheDocument()
    await userEvent.click(within(countries).getByRole('button', { name: /Show \d+ more/ }))
    await userEvent.click(within(countries).getByRole('checkbox', { name: /Germany/ }))
    expect(router.state.location.search).toBe('?country=germany')
    await waitFor(() =>
      expect(catalog.searchUniversities).toHaveBeenLastCalledWith(
        expect.objectContaining({ countries: ['germany'] }),
        undefined,
      ),
    )
    // The active filter appears as a removable chip.
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter Germany' }))
    expect(router.state.location.search).toBe('')
  })

  it('filters by region and narrows the country list to that region', async () => {
    const router = renderRoute('/universities')
    const filters = await screen.findByRole('complementary', { name: 'Filters' })
    await userEvent.click(within(filters).getByRole('button', { name: 'Asia' }))
    expect(router.state.location.search).toBe('?region=asia')
    await waitFor(() =>
      expect(catalog.searchUniversities).toHaveBeenLastCalledWith(
        expect.objectContaining({ regions: ['asia'] }),
        undefined,
      ),
    )
    const countries = within(filters).getByRole('region', { name: 'Country' })
    expect(within(countries).getByRole('checkbox', { name: /Japan/ })).toBeInTheDocument()
    expect(within(countries).queryByRole('checkbox', { name: /Germany/ })).not.toBeInTheDocument()
    expect(
      within(countries).queryByRole('button', { name: /Show \d+ more/ }),
    ).not.toBeInTheDocument()
  })

  it('explains empty results when filters are active and lets you clear them', async () => {
    const router = renderRoute('/universities?country=france&level=phd')
    expect(await screen.findByText('No universities match your search')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }))
    expect(router.state.location.search).toBe('')
    expect(await screen.findByText('No universities published yet')).toBeInTheDocument()
  })

  it('shows a clear state when the catalogue is not set up', async () => {
    vi.mocked(catalog.searchUniversities).mockRejectedValue(new CatalogError('not_set_up'))
    renderRoute('/universities')
    expect(await screen.findByText('The catalogue isn’t connected yet')).toBeInTheDocument()
    expect(screen.getByText('Results unavailable')).toBeInTheDocument()
  })

  it('offers a retry for transient errors', async () => {
    vi.mocked(catalog.searchUniversities)
      .mockRejectedValueOnce(new CatalogError('network'))
      .mockResolvedValue(page([universitySummary()]))
    renderRoute('/universities')
    await userEvent.click(await screen.findByRole('button', { name: /Try again/ }))
    expect(await screen.findByRole('link', { name: 'Fixture University' })).toBeInTheDocument()
  })

  it('sorting updates the URL', async () => {
    const router = renderRoute('/universities')
    await userEvent.selectOptions(await screen.findByLabelText('Sort by'), 'tuition_asc')
    expect(router.state.location.search).toBe('?sort=tuition_asc')
  })
})

describe('programme pages', () => {
  it('lists programmes with fee and period', async () => {
    vi.mocked(catalog.searchProgrammes).mockResolvedValue(page([programmeSummary()]))
    renderRoute('/programmes')
    expect(await screen.findByRole('link', { name: 'MSc Fixture Studies' })).toBeInTheDocument()
    expect(screen.getByText('€3,000 per semester')).toBeInTheDocument()
  })

  it('programme detail shows verified data and labels what is missing', async () => {
    renderRoute(`/programmes/${programmeDetail.slug}`)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'MSc Fixture Studies' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: 'IELTS Academic' })).toBeInTheDocument()
    expect(
      screen.getByText(/No verified tuition fees are on record for this programme/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Official application information/ })).toHaveAttribute(
      'href',
      'https://example.org/programme',
    )
    expect(screen.getByRole('link', { name: 'Work out the cost' })).toHaveAttribute(
      'href',
      '/cost-calculator?programme=example-slug',
    )
    // Picking it offers the comparison straight away.
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }))
    expect(screen.getByRole('button', { name: 'In your comparison' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Comparison' })).getByRole('link'),
    ).toHaveAttribute('href', '/compare?programme=example-slug')
  })

  it('saving sends guests to log in and back', async () => {
    renderRoute(`/programmes/${programmeDetail.slug}`)
    const save = await screen.findByRole('link', { name: /Save MSc Fixture Studies/ })
    expect(save).toHaveAttribute('href', '/login?next=%2Fprogrammes%2Fexample-slug')
  })
})

describe('scholarship detail', () => {
  it('lists eligible nationalities by name and never invents an amount', async () => {
    renderRoute('/scholarships/example-slug')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fixture Award' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Nigeria')).toBeInTheDocument()
    expect(screen.getByText('Ghana')).toBeInTheDocument()
    expect(
      screen.getAllByText(/The amount varies|Depends on the student, see the official page/).length,
    ).toBeGreaterThan(0)
  })
})

describe('country detail', () => {
  it('always shows the immigration disclaimer', async () => {
    renderRoute('/countries/example-slug')
    expect(
      await screen.findByRole('heading', { level: 1, name: /Study in Germany/ }),
    ).toBeInTheDocument()
    expect(screen.getByText(/does not give immigration advice/)).toBeInTheDocument()
  })
})
