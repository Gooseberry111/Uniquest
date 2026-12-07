import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { DiscoveryLayout } from '@/components/discovery/DiscoveryLayout'
import { CardGridSkeleton, DataErrorState, NoResults } from '@/components/discovery/ResultStates'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { cityOptions, subjectOptions, universityFilterDefs } from '@/features/discovery/filter-defs'
import { parseUniversityFilters } from '@/features/discovery/filters'
import { useCities, useSubjects, useUniversitySearch } from '@/features/discovery/queries'

const SORTS = [
  { value: 'relevance', label: 'Most relevant' },
  { value: 'name', label: 'Name (A to Z)' },
  { value: 'tuition_asc', label: 'Tuition: lowest first' },
  { value: 'tuition_desc', label: 'Tuition: highest first' },
] as const

export default function UniversitiesPage() {
  const [params] = useSearchParams()
  const filters = useMemo(() => parseUniversityFilters(params), [params])
  const { data, error, isPending, isPlaceholderData, refetch } = useUniversitySearch(filters)
  const { data: subjects } = useSubjects()
  const { data: cities } = useCities()

  const defs = useMemo(
    () =>
      universityFilterDefs({
        subjects: subjectOptions(subjects),
        regions: filters.regions,
        cities: cityOptions(cities, filters.countries),
      }),
    [subjects, cities, filters.countries, filters.regions],
  )

  return (
    <>
      <title>Explore universities | Uniquest</title>
      <DiscoveryLayout
        eyebrow="Explore"
        title="Universities worldwide"
        description="Search verified universities by region, country, city, subject and degree level. Tuition is compared only where fees can be fairly annualised."
        searchPlaceholder="University, city, country or programme"
        searchLabel="Search universities"
        defs={defs}
        sortOptions={SORTS}
        defaultSort="relevance"
        total={data?.total}
        noun={{ singular: 'university', plural: 'universities' }}
        page={filters.page}
        pageCount={data?.pageCount ?? 1}
        refreshing={isPlaceholderData}
        failed={Boolean(error)}
      >
        {isPending ? (
          <CardGridSkeleton />
        ) : error ? (
          <DataErrorState error={error} onRetry={() => void refetch()} />
        ) : data.items.length === 0 ? (
          <NoResults noun="universities" />
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((u) => (
              <li key={u.id}>
                <UniversityCard university={u} />
              </li>
            ))}
          </ul>
        )}
      </DiscoveryLayout>
    </>
  )
}
