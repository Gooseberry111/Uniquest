import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { DiscoveryLayout } from '@/components/discovery/DiscoveryLayout'
import { CardGridSkeleton, DataErrorState, NoResults } from '@/components/discovery/ResultStates'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { programmeFilterDefs, subjectOptions } from '@/features/discovery/filter-defs'
import { parseProgrammeFilters } from '@/features/discovery/filters'
import { useProgrammeSearch, useSubjects } from '@/features/discovery/queries'

const SORTS = [
  { value: 'relevance', label: 'Most relevant' },
  { value: 'name', label: 'Title (A to Z)' },
  { value: 'deadline', label: 'Deadline: soonest first' },
  { value: 'tuition_asc', label: 'Tuition: lowest first' },
  { value: 'tuition_desc', label: 'Tuition: highest first' },
] as const

export default function ProgrammesPage() {
  const [params] = useSearchParams()
  const filters = useMemo(() => parseProgrammeFilters(params), [params])
  const { data, error, isPending, isPlaceholderData, refetch } = useProgrammeSearch(filters)
  const { data: subjects } = useSubjects()
  const defs = useMemo(
    () => programmeFilterDefs({ subjects: subjectOptions(subjects), regions: filters.regions }),
    [subjects, filters.regions],
  )

  return (
    <>
      <title>Explore programmes | Uniquest</title>
      <DiscoveryLayout
        eyebrow="Programmes"
        title="Find your programme"
        description="Bachelor’s, Master’s and PhD programmes with their tuition, entry requirements, intakes and deadlines, each linked to its official source."
        searchPlaceholder="Computer Science, Data Science, Law, Medicine..."
        searchLabel="Search programmes"
        defs={defs}
        sortOptions={SORTS}
        defaultSort="relevance"
        total={data?.total}
        noun={{ singular: 'programme', plural: 'programmes' }}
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
          <NoResults noun="programmes" />
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((p) => (
              <li key={p.id}>
                <ProgrammeCard programme={p} />
              </li>
            ))}
          </ul>
        )}
      </DiscoveryLayout>
    </>
  )
}
