import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  getCountry,
  getCountryTuitionOverview,
  getPlatformStats,
  getProgramme,
  getScholarship,
  getUniversity,
  getUniversityFees,
  listCities,
  listCountries,
  listCurrencies,
  listDegreeLevels,
  listSubjects,
  searchProgrammes,
  searchScholarships,
  searchUniversities,
  type ProgrammeSearchOptions,
} from '@/services/catalog'
import type { ProgrammeFilters, ScholarshipFilters, UniversityFilters } from './filters'

const REFERENCE = { staleTime: 60 * 60_000 } as const

export function useUniversitySearch(filters: UniversityFilters, pageSize?: number) {
  return useQuery({
    queryKey: ['universities', 'search', filters, pageSize],
    queryFn: () => searchUniversities(filters, pageSize),
    placeholderData: keepPreviousData,
  })
}

export function useProgrammeSearch(
  filters: ProgrammeFilters,
  options: ProgrammeSearchOptions = {},
) {
  return useQuery({
    queryKey: ['programmes', 'search', filters, options],
    queryFn: () => searchProgrammes(filters, options),
    placeholderData: keepPreviousData,
  })
}

export function useScholarshipSearch(filters: ScholarshipFilters, pageSize?: number) {
  return useQuery({
    queryKey: ['scholarships', 'search', filters, pageSize],
    queryFn: () => searchScholarships(filters, pageSize),
    placeholderData: keepPreviousData,
  })
}

export function useCountries() {
  return useQuery({ queryKey: ['countries'], queryFn: listCountries, ...REFERENCE })
}

export function usePlatformStats() {
  return useQuery({ queryKey: ['platform-stats'], queryFn: getPlatformStats })
}

export function useCountryTuitionOverview() {
  return useQuery({ queryKey: ['country-tuition'], queryFn: getCountryTuitionOverview })
}

export function useSubjects() {
  return useQuery({ queryKey: ['subjects'], queryFn: listSubjects, ...REFERENCE })
}

export function useDegreeLevels() {
  return useQuery({ queryKey: ['degree-levels'], queryFn: listDegreeLevels, ...REFERENCE })
}

export function useCurrencies() {
  return useQuery({ queryKey: ['currencies'], queryFn: listCurrencies, ...REFERENCE })
}

export function useCities() {
  return useQuery({ queryKey: ['cities'], queryFn: listCities, ...REFERENCE })
}

export function useUniversity(slug: string) {
  return useQuery({ queryKey: ['university', slug], queryFn: () => getUniversity(slug) })
}

export function useUniversityFees(universityId: string | undefined) {
  return useQuery({
    queryKey: ['university-fees', universityId],
    queryFn: () => getUniversityFees(universityId!),
    enabled: Boolean(universityId),
  })
}

export function useProgramme(slug: string) {
  return useQuery({
    queryKey: ['programme', slug],
    queryFn: () => getProgramme(slug),
    enabled: Boolean(slug),
  })
}

export function useScholarship(slug: string) {
  return useQuery({ queryKey: ['scholarship', slug], queryFn: () => getScholarship(slug) })
}

export function useCountry(slug: string) {
  return useQuery({ queryKey: ['country', slug], queryFn: () => getCountry(slug) })
}
