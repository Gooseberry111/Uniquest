import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'
import { paths, universitiesSearchUrl } from '@/routes/paths'

describe('cn', () => {
  it('joins and de-duplicates conflicting Tailwind classes', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
    expect(cn('a', false, undefined, 'b')).toBe('a b')
  })

  it('treats custom font-size and colour tokens as non-conflicting', () => {
    expect(cn('text-section', 'text-ink')).toBe('text-section text-ink')
    expect(cn('text-hero-sm', 'text-hero')).toBe('text-hero')
  })

  it('resolves custom radius and shadow tokens', () => {
    expect(cn('rounded-xl', 'rounded-card')).toBe('rounded-card')
    expect(cn('shadow-soft', 'shadow-lift')).toBe('shadow-lift')
  })
})

describe('paths', () => {
  it('encodes slugs safely', () => {
    expect(paths.university('tu-munich')).toBe('/universities/tu-munich')
    expect(paths.programme('a b/c')).toBe('/programmes/a%20b%2Fc')
  })

  it('builds universities search URLs', () => {
    expect(universitiesSearchUrl('  ')).toBe('/universities')
    expect(universitiesSearchUrl(' computer science ')).toBe('/universities?q=computer+science')
    expect(universitiesSearchUrl('A&B')).toBe('/universities?q=A%26B')
  })
})
