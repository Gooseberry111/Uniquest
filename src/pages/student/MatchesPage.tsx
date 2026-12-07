import { ArrowLeft, Target, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { MatchResults } from '@/components/matching/MatchResults'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { describeCriteria } from '@/features/matching/criteria'
import {
  useDeleteSavedSearch,
  useReferences,
  useSavedSearch,
  useSavedSearches,
} from '@/features/matching/queries'
import type { MatchCriteria, MatchResult } from '@/features/matching/types'
import { paths } from '@/routes/paths'
import type { SavedSearchResults } from '@/services/matching'
import { formatDate } from '@/utils/format'
import { ProfileState } from './ProfileState'

function Used({ criteria }: { criteria: MatchCriteria }) {
  const refs = useReferences()
  if (!refs) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Answers used">
      {describeCriteria(criteria, refs).map((u) => (
        <li
          key={`${u.section}-${u.text}`}
          className="rounded-full border border-line bg-white px-3 py-1 text-sm font-medium text-ink"
        >
          {u.text}
        </li>
      ))}
    </ul>
  )
}

/** What is different now from when the search was saved. */
function changeNote(saved: SavedSearchResults, r: MatchResult): string | undefined {
  const before = saved.before[r.candidate.id]
  if (!before) return 'New since you saved'
  if (before.eligibility !== r.eligibility.status) return 'Eligibility has changed'
  return before.score !== null && before.score !== r.score ? `Was ${before.score}%` : undefined
}

function Saved({ id }: { id: string }) {
  const { data, error, isPending, refetch } = useSavedSearch(id)
  if (isPending) return <Skeleton className="h-96 rounded-[1.25rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t open this search"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  if (!data)
    return (
      <EmptyState
        icon={Target}
        titleAs="h1"
        title="This search no longer exists"
        description="You may have deleted it."
        className="bg-white"
        action={
          <Button asChild variant="outline">
            <Link to={paths.dashboardMatches}>My matches</Link>
          </Button>
        }
      />
    )
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col items-start">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
          <Link to={paths.dashboardMatches}>
            <ArrowLeft aria-hidden="true" />
            My matches
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight text-ink">{data.title}</h1>
        <p className="mt-2 mb-4 text-ink-secondary">
          Saved on {formatDate(data.createdAt)}. The results below use today’s records.
        </p>
        <Used criteria={data.criteria} />
      </header>
      <MatchResults criteria={data.criteria} note={(r) => changeNote(data, r)} />
    </div>
  )
}

function SavedList() {
  const { data } = useSavedSearches()
  const remove = useDeleteSavedSearch()
  if (!data?.length) return null
  return (
    <section aria-labelledby="saved-title">
      <h2 id="saved-title" className="text-lg font-bold tracking-tight text-ink">
        Saved searches
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.map((s) => (
          <li
            key={s.id}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white py-3 pr-3 pl-4 shadow-soft"
          >
            <Link
              to={`${paths.dashboardMatches}?saved=${s.id}`}
              className="min-w-0 flex-1 text-ink hover:text-primary"
            >
              <span className="block truncate text-sm font-semibold">{s.title}</span>
              <span className="text-xs text-ink-secondary">{formatDate(s.createdAt)}</span>
            </Link>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Delete ${s.title}`}
              disabled={remove.isPending}
              className="hover:text-danger"
              onClick={() => {
                if (window.confirm('Delete this saved search?')) remove.mutate(s.id)
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {remove.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {remove.error.message}
        </p>
      )}
    </section>
  )
}

/** Matches for the saved profile, always worked out from current records. */
export default function MatchesPage() {
  const [params] = useSearchParams()
  const saved = params.get('saved')
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <title>My matches | Uniquest</title>
      {saved && /^[0-9a-f-]{36}$/i.test(saved) ? (
        <Saved key={saved} id={saved} />
      ) : (
        <>
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-ink">My matches</h1>
              <p className="mt-2 text-ink-secondary">Based on the answers in your profile.</p>
            </div>
            <Button asChild variant="outline">
              <Link to={paths.findMyUniversity}>Try other answers</Link>
            </Button>
          </header>
          <SavedList />
          <ProfileState>
            {(profile) =>
              profile.goals.degreeLevelId ? (
                <MatchResults criteria={profile} />
              ) : (
                <EmptyState
                  icon={Target}
                  titleAs="h2"
                  title="Tell us what you want to study"
                  description="Choose a degree in your profile, and your matches appear here."
                  className="bg-white"
                  action={
                    <Button asChild>
                      <Link to={`${paths.dashboardProfile}#goals`}>Add my goals</Link>
                    </Button>
                  }
                />
              )
            }
          </ProfileState>
        </>
      )}
    </div>
  )
}
