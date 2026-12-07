import { CalendarPlus, ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChecklistProgress } from '@/components/workspace/Checklist'
import { DateForm } from '@/components/workspace/DateForm'
import { DateRow } from '@/components/workspace/DatesList'
import { StatusSelect } from '@/components/workspace/StatusSelect'
import { TabLinks } from '@/components/workspace/TabLinks'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import {
  describeApplicationDeadline,
  describeStart,
  daysUntil,
  STAGES,
  stageOf,
} from '@/features/workspace/labels'
import {
  useApplications,
  useDates,
  useOwnDates,
  useSaveOwnDate,
} from '@/features/workspace/queries'
import type { Application } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { newApplicationUrl, paths } from '@/routes/paths'
import { formatDate } from '@/utils/format'

function ApplicationCard({ application: a }: { application: Application }) {
  const start = describeStart(a)
  const deadline =
    a.deadline && stageOf(a.status) === 'open' ? describeApplicationDeadline(a.deadline) : null
  return (
    <li className="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
      <h3 className="text-[1.0625rem] leading-snug font-semibold tracking-tight break-words text-ink">
        <Link to={paths.dashboardApplication(a.id)} className="hover:text-primary hover:underline">
          {a.title}
        </Link>
      </h3>
      <p className="mt-1 text-sm font-medium break-words text-ink/80">{a.university}</p>
      {start && <p className="mt-1 text-sm text-ink-secondary">Starts {start}</p>}
      <p
        className={cn(
          'mt-3 text-sm',
          deadline?.urgent ? 'font-semibold text-warning' : 'text-ink-secondary',
        )}
      >
        {deadline
          ? deadline.text
          : stageOf(a.status) === 'open'
            ? 'No deadline set yet'
            : `Since ${formatDate(a.statusChangedAt)}`}
      </p>
      <div className="mt-auto flex flex-col gap-4 pt-4">
        {a.documents.length > 0 && <ChecklistProgress documents={a.documents} />}
        <StatusSelect application={a} />
      </div>
    </li>
  )
}

function Applications() {
  const { data, error, isPending, refetch } = useApplications()
  if (isPending) return <Skeleton className="h-64 rounded-[1.25rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t load your applications"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  if (!data.length)
    return (
      <EmptyState
        icon={ClipboardList}
        titleAs="h2"
        title="No applications yet"
        description="Add a programme you want to apply to. You get a document checklist, and reminders before the deadline."
        className="bg-white"
        action={
          <>
            <Button asChild>
              <Link to={newApplicationUrl()}>Add an application</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={paths.programmes}>Explore programmes</Link>
            </Button>
          </>
        }
      />
    )
  return STAGES.map((stage) => {
    const mine = data.filter((a) => stageOf(a.status) === stage.value)
    if (!mine.length) return null
    return (
      <section key={stage.value} aria-labelledby={`stage-${stage.value}`}>
        <h2 id={`stage-${stage.value}`} className="text-lg font-bold tracking-tight text-ink">
          {stage.title} <span className="font-medium text-ink-secondary">{mine.length}</span>
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {mine.map((a) => (
            <ApplicationCard key={a.id} application={a} />
          ))}
        </ul>
      </section>
    )
  })
}

function Dates() {
  const { data, error, isPending, refetch } = useDates()
  const { data: own } = useOwnDates()
  const save = useSaveOwnDate()
  const [adding, setAdding] = useState(false)
  if (isPending) return <Skeleton className="h-64 rounded-[1.25rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t load your dates"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  // A closed scholarship or saved programme is nothing to act on.
  const past = data.filter(
    (d) => daysUntil(d.dueOn) < 0 && d.source !== 'programme' && d.source !== 'scholarship',
  )
  const coming = data.filter((d) => daysUntil(d.dueOn) >= 0)
  const done = own?.filter((d) => d.done) ?? []
  const empty = !past.length && !coming.length && !done.length

  return (
    <>
      {adding ? (
        <DateForm onClose={() => setAdding(false)} />
      ) : (
        !empty && (
          <Button variant="outline" className="self-start" onClick={() => setAdding(true)}>
            <CalendarPlus aria-hidden="true" />
            Add a date
          </Button>
        )
      )}
      {empty && !adding && (
        <EmptyState
          icon={CalendarPlus}
          titleAs="h2"
          title="No dates yet"
          description="Deadlines of your applications and saved programmes appear here. You can also add your own, such as an English test."
          className="bg-white"
          action={<Button onClick={() => setAdding(true)}>Add a date</Button>}
        />
      )}
      {past.length > 0 && (
        <section aria-labelledby="past-title">
          <h2 id="past-title" className="text-lg font-bold tracking-tight text-ink">
            Date has passed
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {past.map((d) => (
              <DateRow key={`${d.source}-${d.itemId}`} date={d} editable />
            ))}
          </ul>
        </section>
      )}
      {coming.length > 0 && (
        <section aria-labelledby="coming-title">
          <h2 id="coming-title" className="text-lg font-bold tracking-tight text-ink">
            Coming up
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {coming.map((d) => (
              <DateRow key={`${d.source}-${d.itemId}-${d.dueOn}`} date={d} editable />
            ))}
          </ul>
        </section>
      )}
      {done.length > 0 && (
        <section aria-labelledby="done-title">
          <h2 id="done-title" className="text-lg font-bold tracking-tight text-ink">
            Done
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {done.map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-3 rounded-xl border border-line bg-white py-2 pr-2 pl-4 text-sm"
              >
                <span className="min-w-0 flex-1 break-words text-ink-secondary">
                  {d.title}, {formatDate(d.dueOn)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Put ${d.title} back`}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ ...d, done: false })}
                >
                  Put back
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** Where each application stands, and everything that has a date. */
export default function ApplicationsPage() {
  const [params] = useSearchParams()
  const dates = params.get('view') === 'dates'
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <title>{`${dates ? 'Dates' : 'Applications'} | Uniquest`}</title>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Applications</h1>
          <p className="mt-2 text-ink-secondary">
            You apply on each university’s own site. Keep track of it here.
          </p>
        </div>
        <Button asChild>
          <Link to={newApplicationUrl()}>
            <Plus aria-hidden="true" />
            Add application
          </Link>
        </Button>
      </header>
      <TabLinks
        label="Applications and dates"
        tabs={[
          { label: 'Applications', to: paths.dashboardApplications, active: !dates },
          { label: 'Dates', to: paths.dashboardDates, active: dates },
        ]}
      />
      {dates ? <Dates /> : <Applications />}
    </div>
  )
}
