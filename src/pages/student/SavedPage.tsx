import { BookOpen, Building2, HandCoins, Heart, SearchX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ProgrammeCard } from '@/components/programmes/ProgrammeCard'
import { ScholarshipCard } from '@/components/scholarships/ScholarshipCard'
import { UniversityCard } from '@/components/universities/UniversityCard'
import { TabLinks } from '@/components/workspace/TabLinks'
import { TrackButton } from '@/components/workspace/TrackButton'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { DEGREE_LEVELS } from '@/constants/catalog'
import { useSaved, useToggleSaved } from '@/features/workspace/queries'
import {
  filterSaved,
  useSavedProgrammes,
  useSavedScholarships,
  useSavedUniversities,
  type SavedFilter,
  type SavedRecord,
  type SavedSort,
} from '@/features/workspace/saved-records'
import type { SavedItem, SavedKind } from '@/features/workspace/types'
import { paths } from '@/routes/paths'
import { formatDate, pluralize } from '@/utils/format'

const TABS: Record<
  SavedKind,
  { label: string; noun: string; icon: typeof Heart; explore: string; sorts: SavedSort[] }
> = {
  programmes: {
    label: 'Programmes',
    noun: 'programme',
    icon: BookOpen,
    explore: paths.programmes,
    sorts: ['recent', 'deadline', 'tuition', 'name'],
  },
  universities: {
    label: 'Universities',
    noun: 'university',
    icon: Building2,
    explore: paths.universities,
    sorts: ['recent', 'tuition', 'name'],
  },
  scholarships: {
    label: 'Scholarships',
    noun: 'scholarship',
    icon: HandCoins,
    explore: paths.scholarships,
    sorts: ['recent', 'deadline', 'name'],
  },
}
const KINDS = Object.keys(TABS) as SavedKind[]
const SORT_LABEL: Record<SavedSort, string> = {
  recent: 'Newest first',
  deadline: 'Closing soonest',
  tuition: 'Lowest tuition',
  name: 'Name',
}

/** Saved, but no longer published: nothing to show except the way to remove it. */
function Unavailable({ kind, items }: { kind: SavedKind; items: readonly SavedItem[] }) {
  const { mutate, isPending } = useToggleSaved()
  if (!items.length) return null
  return (
    <ul className="flex flex-col gap-2">
      {items.map((i) => (
        <li
          key={i.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white py-2 pr-2 pl-4 text-sm text-ink-secondary"
        >
          A {TABS[kind].noun} you saved on {formatDate(i.savedAt)} is no longer published.
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => mutate({ kind, id: i.id, name: `the ${TABS[kind].noun}`, on: false })}
          >
            Remove
          </Button>
        </li>
      ))}
    </ul>
  )
}

function Results<T>({
  kind,
  items,
  result,
  children,
}: {
  kind: SavedKind
  items: readonly SavedItem[]
  result: {
    list: SavedRecord<T>[]
    isPending: boolean
    error: Error | null
    refetch: () => unknown
  }
  children: (r: SavedRecord<T>) => ReactNode
}) {
  const tab = TABS[kind]
  const [filter, setFilter] = useState<SavedFilter>({
    q: '',
    country: '',
    level: '',
    sort: 'recent',
  })
  const set = (change: Partial<SavedFilter>) => setFilter({ ...filter, ...change })

  if (!items.length)
    return (
      <EmptyState
        icon={tab.icon}
        titleAs="h2"
        title={`No saved ${tab.label.toLowerCase()} yet`}
        description={`Choose the heart on a ${tab.noun} to keep it here.`}
        className="bg-white"
        action={
          <Button asChild>
            <Link to={tab.explore}>Explore {tab.label.toLowerCase()}</Link>
          </Button>
        }
      />
    )
  if (result.isPending) return <Skeleton className="h-96 rounded-[1.25rem]" />
  if (result.error)
    return (
      <ErrorState
        title="We couldn’t load what you saved"
        description={result.error.message}
        action={<Button onClick={() => void result.refetch()}>Try again</Button>}
      />
    )

  const countries = [
    ...new Map(result.list.flatMap((r) => (r.country ? [[r.country.slug, r.country.name]] : []))),
  ].sort((a, b) => a[1]!.localeCompare(b[1]!)) as [string, string][]
  const levels = DEGREE_LEVELS.filter((l) => result.list.some((r) => r.levels.includes(l.code)))
  const shown = filterSaved(result.list, filter)
  const filtered = Boolean(filter.q.trim() || filter.country || filter.level)

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          type="search"
          aria-label={`Search your saved ${tab.label.toLowerCase()}`}
          placeholder="Search"
          maxLength={100}
          value={filter.q}
          onChange={(e) => set({ q: e.target.value })}
        />
        <NativeSelect
          aria-label="Country"
          value={filter.country}
          onChange={(e) => set({ country: e.target.value })}
        >
          <option value="">All countries</option>
          {countries.map(([slug, name]) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Degree"
          value={filter.level}
          onChange={(e) => set({ level: e.target.value })}
        >
          <option value="">All degrees</option>
          {levels.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Sort by"
          value={filter.sort}
          onChange={(e) => set({ sort: e.target.value as SavedSort })}
        >
          {tab.sorts.map((s) => (
            <option key={s} value={s}>
              {SORT_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <p role="status" className="sr-only">
        {pluralize(shown.length, 'result')}
      </p>
      {shown.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <li key={r.id} className="flex min-w-0 flex-col gap-2">
              {children(r)}
            </li>
          ))}
        </ul>
      ) : (
        filtered && (
          <EmptyState
            icon={SearchX}
            titleAs="h2"
            title="Nothing fits these filters"
            className="bg-white"
            action={
              <Button variant="outline" onClick={() => set({ q: '', country: '', level: '' })}>
                Clear filters
              </Button>
            }
          />
        )
      )}
      <Unavailable
        kind={kind}
        items={items.filter((i) => !result.list.some((r) => r.id === i.id))}
      />
    </>
  )
}

function Programmes({ items }: { items: SavedItem[] }) {
  return (
    <Results kind="programmes" items={items} result={useSavedProgrammes(items)}>
      {(r) => (
        <>
          <ProgrammeCard programme={r.record} />
          <TrackButton
            programmeId={r.id}
            slug={r.record.slug}
            className="justify-center shadow-soft"
          />
        </>
      )}
    </Results>
  )
}

function Universities({ items }: { items: SavedItem[] }) {
  return (
    <Results kind="universities" items={items} result={useSavedUniversities(items)}>
      {(r) => <UniversityCard university={r.record} />}
    </Results>
  )
}

function Scholarships({ items }: { items: SavedItem[] }) {
  return (
    <Results kind="scholarships" items={items} result={useSavedScholarships(items)}>
      {(r) => <ScholarshipCard scholarship={r.record} />}
    </Results>
  )
}

const VIEW = { programmes: Programmes, universities: Universities, scholarships: Scholarships }

export default function SavedPage() {
  const [params] = useSearchParams()
  const { data, error, isPending, refetch } = useSaved()
  const asked = KINDS.find((k) => k === params.get('tab'))
  // Without a choice, start where there is something to see.
  const kind = asked ?? KINDS.find((k) => data?.[k].length) ?? 'programmes'
  const View = VIEW[kind]
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <title>Saved | Uniquest</title>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Saved</h1>
      <TabLinks
        label="What you saved"
        tabs={KINDS.map((k) => ({
          label: TABS[k].label,
          to: `${paths.dashboardSaved}?tab=${k}`,
          active: k === kind,
          count: data?.[k].length,
        }))}
      />
      {isPending ? (
        <Skeleton className="h-96 rounded-[1.25rem]" />
      ) : error ? (
        <ErrorState
          title="We couldn’t load what you saved"
          description={error.message}
          action={<Button onClick={() => void refetch()}>Try again</Button>}
        />
      ) : (
        <View key={kind} items={data[kind]} />
      )}
    </div>
  )
}
