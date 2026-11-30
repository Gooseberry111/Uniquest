import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SearchBar } from '@/components/ui/search-bar'

describe('Button', () => {
  it('defaults to type="button" so it never submits forms accidentally', () => {
    render(<Button>Save</Button>)
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button')
  })

  it('is disabled and aria-busy while loading', () => {
    render(<Button loading>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('renders its child element when asChild is set', () => {
    render(
      <Button asChild>
        <a href="/register">Get Started</a>
      </Button>,
    )
    const link = screen.getByRole('link', { name: 'Get Started' })
    expect(link).toHaveAttribute('href', '/register')
    expect(link.className).toContain('bg-brand-gradient')
  })
})

describe('Field', () => {
  it('associates label, hint and error with the control', () => {
    const { rerender } = render(
      <Field label="Email" hint="We never share it">
        <Input />
      </Field>,
    )
    const input = screen.getByLabelText('Email')
    expect(input).toHaveAccessibleDescription('We never share it')
    expect(input).not.toHaveAttribute('aria-invalid')

    rerender(
      <Field label="Email" hint="We never share it" error="Enter a valid email">
        <Input />
      </Field>,
    )
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email')
  })
})

describe('SearchBar', () => {
  it('submits the trimmed query', async () => {
    const onSearch = vi.fn()
    render(<SearchBar onSearch={onSearch} />)
    await userEvent.type(screen.getByRole('searchbox'), '  data science  {enter}')
    expect(onSearch).toHaveBeenCalledWith('data science')
  })

  it('exposes a search landmark and an accessible submit button', () => {
    render(<SearchBar onSearch={() => {}} />)
    expect(screen.getByRole('search')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute('type', 'submit')
  })
})

describe('Logo', () => {
  it('keeps an accessible name in icon-only form', () => {
    render(<Logo variant="icon" />)
    expect(screen.getByText('Uniquest')).toHaveClass('sr-only')
  })
})
