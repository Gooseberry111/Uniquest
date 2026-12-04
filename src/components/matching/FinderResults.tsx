import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Breadcrumbs, DetailHeader } from '@/components/detail/DetailLayout'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/authentication/auth-context'
import { describeCriteria, titleFor } from '@/features/matching/criteria'
import { useReferences, useSaveSearch, type Matches } from '@/features/matching/queries'
import type { MatchCriteria } from '@/features/matching/types'
import { SECTIONS } from '@/features/student/completion'
import { saveAnswers, useSaveProfile } from '@/features/student/queries'
import { MAX_CHOICES } from '@/features/student/schemas'
import { finderLogin, finderUrl, paths } from '@/routes/paths'
import { MatchResults } from './MatchResults'

interface Props {
  criteria: MatchCriteria
  /** The answers differ from the saved profile. */
  changed: boolean
  onReset: () => void
}

function Keep({ data, criteria, changed, onReset }: Props & { data: Matches }) {
  const { status } = useAuth()
  const refs = useReferences()
  const saveSearch = useSaveSearch()
  const saveProfile = useSaveProfile(saveAnswers)
  const [tooMany, setTooMany] = useState(false)
  if (!refs) return null

  if (status !== 'signed_in')
    return (
      <p className="rounded-2xl border border-line bg-white px-5 py-4 text-sm text-ink-secondary">
        <Link to={finderLogin('results')} className="font-semibold text-primary hover:underline">
          Log in
        </Link>{' '}
        or{' '}
        <Link to={paths.register} className="font-semibold text-primary hover:underline">
          create a free account
        </Link>{' '}
        to save searches and answers.
      </p>
    )

  function keepInProfile() {
    const { countryIds, subjectIds } = criteria.goals
    const over = countryIds.length > MAX_CHOICES || subjectIds.length > MAX_CHOICES
    setTooMany(over)
    if (!over) saveProfile.mutate(criteria)
  }
  const error = tooMany
    ? `A profile holds up to ${MAX_CHOICES} countries and ${MAX_CHOICES} subjects. Remove a few first.`
    : (saveSearch.error?.message ?? saveProfile.error?.message)
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        {saveSearch.isSuccess && saveSearch.variables?.criteria === criteria ? (
          <p role="status" className="text-sm font-medium text-success">
            Search saved.{' '}
            <Link to={paths.dashboardMatches} className="font-semibold underline">
              Open My matches
            </Link>
          </p>
        ) : (
          <Button
            size="sm"
            loading={saveSearch.isPending}
            onClick={() =>
              saveSearch.mutate({
                title: titleFor(criteria, refs),
                criteria,
                weights: data.weights,
                results: data.results,
              })
            }
          >
            Save this search
          </Button>
        )}
        {changed && (
          <>
            <Button
              size="sm"
              variant="secondary"
              loading={saveProfile.isPending}
              onClick={keepInProfile}
            >
              Save answers to my profile
            </Button>
            <Button size="sm" variant="ghost" onClick={onReset}>
              Use my profile’s answers
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** The answers given, each one click from being changed, and the matches they lead to. */
export function FinderResults({ criteria, changed, onReset }: Props) {
  const refs = useReferences()
  const used = refs ? describeCriteria(criteria, refs) : []
  const skipped = refs ? SECTIONS.filter((s) => !used.some((u) => u.section === s.key)) : []
  return (
    <div className="flex-1 pb-16">
      <DetailHeader>
        <div className="mx-auto max-w-5xl">
          <Breadcrumbs
            items={[
              { label: 'Find my university', to: paths.findMyUniversity },
              { label: 'Your matches' },
            ]}
          />
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Your matches
          </h1>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Your answers">
            {used.map((u) => (
              <li key={`${u.section}-${u.text}`}>
                <Link
                  to={finderUrl(u.section)}
                  className="inline-flex min-h-9 items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1 text-sm font-medium text-ink hover:border-primary/40"
                >
                  {u.text}
                  <Pencil className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="sr-only">(change)</span>
                </Link>
              </li>
            ))}
            {skipped.map((s) => (
              <li key={s.key}>
                <Link
                  to={finderUrl(s.key)}
                  className="inline-flex min-h-9 items-center rounded-full border border-dashed border-primary/40 px-3.5 py-1 text-sm font-medium text-primary hover:bg-white"
                >
                  Add {s.key === 'english' ? 'English' : s.title.toLowerCase()}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </DetailHeader>
      <Container>
        <div className="mx-auto max-w-5xl">
          <MatchResults
            criteria={criteria}
            header={(data) => (
              <Keep data={data} criteria={criteria} changed={changed} onReset={onReset} />
            )}
          />
        </div>
      </Container>
    </div>
  )
}
