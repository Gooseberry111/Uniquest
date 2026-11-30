import { describe, expect, it } from 'vitest'
import {
  activeFilterChips,
  subjectOptions,
  universityFilterDefs,
} from '@/features/discovery/filter-defs'
import {
  clearFilters,
  countActiveFilters,
  pageCount,
  resolveCountries,
  parseProgrammeFilters,
  parseScholarshipFilters,
  parseUniversityFilters,
  tuitionRange,
  withParams,
} from '@/features/discovery/filters'
import { CatalogError, toCatalogError } from '@/services/errors'
import { SupabaseNotConfiguredError } from '@/lib/supabase'
import { pageWindow } from '@/utils/pagination'

const sp = (s: string) => new URLSearchParams(s)

describe('parseUniversityFilters', () => {
  it('reads valid values from the URL', () => {
    const f = parseUniversityFilters(
      sp(
        'q=data&country=germany&country=france&level=master&type=public&tuition=5k-15k&intake=10&intake=2&scholarship=1&intl=1&max_duration=24&sort=tuition_asc&page=3',
      ),
    )
    expect(f).toMatchObject({
      q: 'data',
      countries: ['germany', 'france'],
      levels: ['master'],
      types: ['public'],
      tuition: '5k-15k',
      intakes: [2, 10],
      scholarship: true,
      international: true,
      maxDuration: 24,
      sort: 'tuition_asc',
      page: 3,
    })
  })

  it('drops anything not on the allow-lists', () => {
    const f = parseUniversityFilters(
      sp(
        'country=Ger many&country=../etc&level=diploma&type=secret&tuition=free-money&intake=13&intake=0&sort=drop table&page=-1&max_duration=999',
      ),
    )
    expect(f.countries).toEqual([])
    expect(f.levels).toEqual([])
    expect(f.types).toEqual([])
    expect(f.tuition).toBeUndefined()
    expect(f.intakes).toEqual([])
    expect(f.sort).toBe('relevance')
    expect(f.page).toBe(1)
    expect(f.maxDuration).toBeUndefined()
  })

  it('supports comma separated lists and removes duplicates', () => {
    expect(parseUniversityFilters(sp('country=germany,france,germany')).countries).toEqual([
      'germany',
      'france',
    ])
  })

  it('caps search text length', () => {
    expect(parseUniversityFilters(sp(`q=${'a'.repeat(500)}`)).q).toHaveLength(120)
  })
})

describe('other parsers', () => {
  it('programme filters default to relevance', () => {
    expect(parseProgrammeFilters(sp('')).sort).toBe('relevance')
  })

  it('scholarship filters validate nationality codes', () => {
    expect(parseScholarshipFilters(sp('nationality=ng')).nationality).toBe('NG')
    expect(parseScholarshipFilters(sp('nationality=nigeria')).nationality).toBeUndefined()
    expect(parseScholarshipFilters(sp('')).sort).toBe('deadline')
  })
})

describe('URL helpers', () => {
  it('withParams replaces values, removes empty ones and resets the page', () => {
    const next = withParams(sp('q=law&country=germany&page=4'), {
      country: ['france', 'spain'],
      scholarship: true,
      level: [],
    })
    expect(next.getAll('country')).toEqual(['france', 'spain'])
    expect(next.get('scholarship')).toBe('1')
    expect(next.has('level')).toBe(false)
    expect(next.has('page')).toBe(false)
    expect(next.get('q')).toBe('law')
  })

  it('withParams keeps an explicit page but drops page 1', () => {
    expect(withParams(sp('q=a'), { page: 3 }).get('page')).toBe('3')
    expect(withParams(sp('page=3'), { page: 1 }).has('page')).toBe(false)
  })

  it('counts active filters but not search, sort or page', () => {
    expect(countActiveFilters(sp('q=x&sort=name&page=2&country=a&country=b&scholarship=1'))).toBe(3)
  })

  it('clearFilters keeps only the search and sort', () => {
    expect(clearFilters(sp('q=x&sort=name&country=a&page=3')).toString()).toBe('q=x&sort=name')
  })

  it('tuition bands map to EUR ranges', () => {
    expect(tuitionRange('free')).toEqual({ min: undefined, max: 0 })
    expect(tuitionRange('15k-30k')).toEqual({ min: 15000, max: 30000 })
    expect(tuitionRange(undefined)).toEqual({})
  })

  it('pageCount never returns zero', () => {
    expect(pageCount(0)).toBe(1)
    expect(pageCount(25, 12)).toBe(3)
  })
})

describe('resolveCountries', () => {
  it('passes countries through when no region is selected', () => {
    expect(resolveCountries(['germany'], [])).toEqual(['germany'])
  })
  it('expands a region into its countries', () => {
    expect(resolveCountries([], ['north-america']).sort()).toEqual(['canada', 'united-states'])
  })
  it('intersects countries with regions, returning nothing when they do not overlap', () => {
    expect(resolveCountries(['japan', 'germany'], ['asia'])).toEqual(['japan'])
    expect(resolveCountries(['germany'], ['asia'])).toEqual(['no-matching-country'])
  })
  it('only accepts known region slugs from the URL', () => {
    expect(
      parseUniversityFilters(sp('region=asia&region=atlantis&region=middle-east')).regions,
    ).toEqual(['asia', 'middle-east'])
  })
})

describe('filter definitions', () => {
  it('nests subject children under their parent', () => {
    const options = subjectOptions([
      { id: '1', slug: 'computing', name: 'Computing', parentId: null },
      { id: '2', slug: 'data-science', name: 'Data Science', parentId: '1' },
      { id: '3', slug: 'law', name: 'Law', parentId: null },
    ])
    expect(options.map((o) => [o.value, o.depth ?? 0])).toEqual([
      ['computing', 0],
      ['data-science', 1],
      ['law', 0],
    ])
  })

  it('builds readable chips for active filters', () => {
    const defs = universityFilterDefs({ subjects: [] })
    const chips = activeFilterChips(
      defs,
      sp('country=germany&level=master&scholarship=1&tuition=under-5k'),
    )
    expect(chips.map((c) => c.label)).toEqual([
      'Germany',
      'Master’s',
      'Up to €5,000',
      'Scholarships available',
    ])
  })
})

describe('pageWindow', () => {
  it('shows every page when there are few', () => {
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5])
  })
  it('collapses long ranges around the current page', () => {
    expect(pageWindow(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20])
    expect(pageWindow(1, 20)).toEqual([1, 2, 'gap', 20])
  })
})

describe('toCatalogError', () => {
  it('maps configuration and schema problems to friendly kinds', () => {
    expect(toCatalogError(new SupabaseNotConfiguredError()).kind).toBe('not_configured')
    expect(toCatalogError({ code: 'PGRST202', message: 'Could not find the function' }).kind).toBe(
      'not_set_up',
    )
    expect(toCatalogError({ code: 'PGRST205' }).kind).toBe('not_set_up')
    expect(toCatalogError(new TypeError('Failed to fetch')).kind).toBe('network')
    expect(toCatalogError({ code: '23505', message: 'duplicate' }).kind).toBe('unknown')
  })

  it('never exposes raw database messages', () => {
    const err = toCatalogError({
      code: 'XX000',
      message: 'relation secret_table has column password',
    })
    expect(err).toBeInstanceOf(CatalogError)
    expect(err.message).not.toMatch(/secret_table/)
  })
})
