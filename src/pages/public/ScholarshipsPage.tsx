import { HandCoins } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { DiscoveryLayout } from '@/components/discovery/DiscoveryLayout'
import { CardGridSkeleton, DataErrorState, NoResults } from '@/components/discovery/ResultStates'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { scholarshipFilterDefs, subjectOptions } from '@/features/discovery/filter-defs'
import { parseScholarshipFilters } from '@/features/discovery/filters'
import { useScholarshipSearch, useSubjects } from '@/features/discovery/queries'
import { listNationalities } from '@/lib/flags'

const SORTS = [
  { value: 'deadline', label: 'Deadline: soonest first' },
  { value: 'relevance', label: 'Most relevant' },
  { value: 'name', label: 'Name (A to Z)' },
] as const

const NATIONALITIES = listNationalities().map((n) => ({ value: n.iso2, label: n.name }))

export default function ScholarshipsPage() {
  const [params] = useSearchParams()
  const filters = useMemo(() => parseScholarshipFilters(params), [params])
  const { data, error, isPending, isPlaceholderData, refetch } = useScholarshipSearch(filters)
  const { data: subjects } = useSubjects()
  const defs = useMemo(
    () =>
      scholarshipFilterDefs({
        subjects: subjectOptions(subjects),
        regions: filters.regions,
        nationalities: NATIONALITIES,
      }),
    [subjects, filters.regions],
  )

  return (
    <>
      <title>Scholarships & funding | Uniquest</title>
      <DiscoveryLayout
        eyebrow="Scholarships & funding"
        title="Fund your studies"
        description="Scholarships from governments, universities and foundations. Funding amounts and eligibility are shown exactly as published by the provider."
        searchPlaceholder="Scholarship, provider or university"
        searchLabel="Search scholarships"
        defs={defs}
        sortOptions={SORTS}
        defaultSort="deadline"
        total={data?.total}
        noun={{ singular: 'scholarship', plural: 'scholarships' }}
        page={filters.page}
        pageCount={data?.pageCount ?? 1}
        refreshing={isPlaceholderData}
        failed={Boolean(error)}
      >
        {isPending ? (
          <CardGridSkeleton variant="compact" />
        ) : error ? (
          <DataErrorState error={error} onRetry={() => void refetch()} />
        ) : data.items.length === 0 ? (
          <NoResults noun="scholarships" icon={HandCoins} />
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((s) => (
              <li key={s.id}>
                <ScholarshipCard scholarship={s} />
              </li>
            ))}
          </ul>
        )}
      </DiscoveryLayout>
    </>
  )
}
