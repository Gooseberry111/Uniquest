import { vi } from 'vitest'
import {
  countryDetail,
  page,
  programmeDetail,
  scholarshipDetail,
  universityDetail,
} from '../fixtures/catalog'

/**
 * Default mock implementations for '@/services/catalog'. Tests call
 * `vi.mock('@/services/catalog', () => catalogMock)` and override individual
 * functions with `vi.mocked(fn).mockResolvedValueOnce(...)`.
 */
export const catalogMock = {
  searchUniversities: vi.fn(async () => page([])),
  searchProgrammes: vi.fn(async () => page([])),
  searchScholarships: vi.fn(async () => page([])),
  listCountries: vi.fn(async () => []),
  getPlatformStats: vi.fn(async () => ({
    countries: 15,
    universities: 0,
    programmes: 0,
    scholarships: 0,
  })),
  getCountryTuitionOverview: vi.fn(async () => []),
  listSubjects: vi.fn(async () => []),
  listCities: vi.fn(async () => []),
  listDegreeLevels: vi.fn(async () => []),
  listCurrencies: vi.fn(async () => []),
  getUniversity: vi.fn(async (slug: string) => (slug === 'example-slug' ? universityDetail : null)),
  getUniversityFees: vi.fn(async () => []),
  getProgramme: vi.fn(async (slug: string) => (slug === 'example-slug' ? programmeDetail : null)),
  getScholarship: vi.fn(async (slug: string) =>
    slug === 'example-slug' ? scholarshipDetail : null,
  ),
  getCountry: vi.fn(async (slug: string) => (slug === 'example-slug' ? countryDetail : null)),
}
