import { ArrowLeft, CalendarPlus, ClipboardList, ExternalLink, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FormActions } from '@/components/student/FormActions'
import { Checklist } from '@/components/workspace/Checklist'
import { DateForm } from '@/components/workspace/DateForm'
import { DateRow } from '@/components/workspace/DatesList'
import { ScheduleFields } from '@/components/workspace/ScheduleFields'
import { StatusSelect } from '@/components/workspace/StatusSelect'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { Textarea } from '@/components/ui/input'
import { useProgramme } from '@/features/discovery/queries'
import { describeApplicationDeadline, describeStart, stageOf } from '@/features/workspace/labels'
import {
  useApplications,
  useDates,
  useDeleteApplication,
  useUpdateApplication,
} from '@/features/workspace/queries'
import type { Application } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { calculatorUrl, paths } from '@/routes/paths'
import type { ProgrammeDetail } from '@/types/catalog'

function Card({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-7"
    >
      <h2 id={`${id}-title`} className="text-lg font-bold tracking-tight text-ink">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function Schedule({
  application: a,
  intakes,
}: {
  application: Application
  intakes: ProgrammeDetail['intakes']
}) {
  const update = useUpdateApplication()
  const initial = {
    intakeId: a.intakeId,
    month: a.month,
    year: a.year,
    deadline: a.deadline,
    remindDays: a.remindDays,
  }
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(false)
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        update.mutate(
          { id: a.id, change: { schedule: value } },
          { onSuccess: () => setSaved(true) },
        )
      }}
    >
      <ScheduleFields
        intakes={intakes}
        value={value}
        onChange={(next) => {
          setValue(next)
          setSaved(false)
        }}
      />
      <FormActions
        submitLabel="Save dates"
        saving={update.isPending}
        saved={saved}
        error={update.error?.message}
      />
    </form>
  )
}

function Notes({ application: a }: { application: Application }) {
  const update = useUpdateApplication()
  const [text, setText] = useState(a.notes ?? '')
  const [saved, setSaved] = useState(false)
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        update.mutate(
          { id: a.id, change: { notes: text.trim() || null } },
          { onSuccess: () => setSaved(true) },
        )
      }}
    >
      <Textarea
        aria-label="Notes"
        maxLength={5000}
        placeholder="Contacts, questions, what you wrote"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
      />
      <FormActions
        submitLabel="Save notes"
        saving={update.isPending}
        saved={saved}
        error={update.error?.message}
      />
    </form>
  )
}

function ImportantDates({ application: a }: { application: Application }) {
  const { data } = useDates()
  const [adding, setAdding] = useState(false)
  const dates = data?.filter((d) => d.applicationId === a.id && d.source === 'date') ?? []
  return (
    <div className="flex flex-col gap-4">
      {dates.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {dates.map((d) => (
            <DateRow key={d.itemId} date={d} editable />
          ))}
        </ul>
      ) : (
        !adding && (
          <p className="text-sm text-ink-secondary">
            Add an interview, a test or a day to follow up.
          </p>
        )
      )}
      {adding ? (
        <DateForm applicationId={a.id} onClose={() => setAdding(false)} />
      ) : (
        <Button size="sm" variant="outline" className="self-start" onClick={() => setAdding(true)}>
          <CalendarPlus aria-hidden="true" />
          Add a date
        </Button>
      )}
    </div>
  )
}

function Details({ application: a }: { application: Application }) {
  const navigate = useNavigate()
  const remove = useDeleteApplication()
  // Only for the intakes to choose from.
  const programme = useProgramme(a.programmeSlug ?? '')
  const start = describeStart(a)
  const deadline =
    a.deadline && stageOf(a.status) === 'open' ? describeApplicationDeadline(a.deadline) : null
  const pill =
    'inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-lavender-soft hover:text-primary'
  return (
    <>
      <header className="flex flex-col items-start">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
          <Link to={paths.dashboardApplications}>
            <ArrowLeft aria-hidden="true" />
            Applications
          </Link>
        </Button>
        <div className="flex w-full flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1 basis-80">
            <h1 className="text-2xl font-bold tracking-tight break-words text-ink sm:text-3xl">
              {a.title}
            </h1>
            <p className="mt-2 text-ink-secondary">
              {[a.university, start && `starts ${start}`].filter(Boolean).join(', ')}
            </p>
            {deadline && (
              <p
                className={cn('mt-2 font-semibold', deadline.urgent ? 'text-warning' : 'text-ink')}
              >
                {deadline.text}
              </p>
            )}
          </div>
          <StatusSelect application={a} className="w-full sm:w-60" />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {a.link && (
            <a href={a.link} target="_blank" rel="noopener noreferrer" className={pill}>
              Official page
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          {a.programmeSlug && (
            <>
              <Link to={paths.programme(a.programmeSlug)} className={pill}>
                Programme details
              </Link>
              <Link to={calculatorUrl({ programme: a.programmeSlug })} className={pill}>
                Work out the cost
              </Link>
            </>
          )}
        </div>
        {a.programmeId && !a.programmeSlug && (
          <p className="mt-4 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
            This programme isn’t published on Uniquest at the moment. Check the university’s own
            site.
          </p>
        )}
      </header>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Card id="documents" title="Documents">
          <Checklist application={a} />
        </Card>
        <div className="flex min-w-0 flex-col gap-6">
          <Card id="schedule" title="Start and deadline">
            {a.programmeSlug && programme.isPending ? (
              <Skeleton className="h-56" />
            ) : (
              <Schedule application={a} intakes={programme.data?.intakes ?? []} />
            )}
          </Card>
          <Card id="dates" title="Important dates">
            <ImportantDates application={a} />
          </Card>
          <Card id="notes" title="Notes">
            <Notes application={a} />
          </Card>
        </div>
      </div>
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="ghost"
          className="-ml-3 text-danger hover:bg-danger-soft hover:text-danger"
          loading={remove.isPending}
          onClick={() => {
            if (window.confirm('Delete this application with its documents, dates and notes?'))
              remove.mutate(a.id, {
                onSuccess: () => void navigate(paths.dashboardApplications, { replace: true }),
              })
          }}
        >
          <Trash2 aria-hidden="true" />
          Delete application
        </Button>
        {remove.error && (
          <p role="alert" className="text-sm font-medium text-danger">
            {remove.error.message}
          </p>
        )}
      </div>
    </>
  )
}

/** One application: where it stands, its documents, dates and notes. */
export default function ApplicationPage() {
  const { id = '' } = useParams()
  const { data, error, isPending, refetch } = useApplications()
  const application = data?.find((a) => a.id === id)
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <title>{`${application?.title ?? 'Application'} | Uniquest`}</title>
      {isPending ? (
        <Skeleton className="h-96 rounded-[1.25rem]" />
      ) : error ? (
        <ErrorState
          title="We couldn’t load this application"
          description={error.message}
          action={<Button onClick={() => void refetch()}>Try again</Button>}
        />
      ) : application ? (
        <Details key={application.id} application={application} />
      ) : (
        <EmptyState
          icon={ClipboardList}
          titleAs="h1"
          title="This application no longer exists"
          description="You may have deleted it."
          className="bg-white"
          action={
            <Button asChild variant="outline">
              <Link to={paths.dashboardApplications}>All applications</Link>
            </Button>
          }
        />
      )}
    </div>
  )
}
