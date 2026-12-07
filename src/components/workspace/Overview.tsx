import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  ClipboardPlus,
  GitCompareArrows,
  HandCoins,
  Search,
  type LucideIcon,
  Check,
  ClipboardList,
  Heart,
  CalendarClock,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/feedback'
import {
  daysUntil,
  describeApplicationDeadline,
  STAGES,
  stageOf,
  statusLabel,
} from '@/features/workspace/labels'
import { useComparisons } from '@/features/finances/queries'
import { useApplications, useDates, useSaved } from '@/features/workspace/queries'
import type { SavedKind } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { newApplicationUrl, paths } from '@/routes/paths'
import { formatDate } from '@/utils/format'
import { DateRow } from './DatesList'

/** The parts of the dashboard overview that show the student's own workspace. */

function Panel({
  id,
  title,
  more,
  children,
}: {
  id: string
  title: string
  more?: { to: string; label: string }
  children: ReactNode
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`${id}-title`} className="text-lg font-bold tracking-tight text-ink">
          {title}
        </h2>
        {more && (
          <Link to={more.to} className="text-sm font-semibold text-primary hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </section>
  )
}

function Blank({ children, to, label }: { children: ReactNode; to: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-3 rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-secondary">
      <p>{children}</p>
      <Link
        to={to}
        className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
      >
        {label}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

const failed = (
  <p role="alert" className="text-sm font-medium text-danger">
    We couldn’t load this part. Reload the page to try again.
  </p>
)

export function UpcomingDates() {
  const { data, error } = useDates()
  const coming = data?.filter((d) => daysUntil(d.dueOn) >= 0) ?? []
  return (
    <Panel
      id="dates"
      title="Coming up"
      more={{
        to: paths.dashboardDates,
        label: coming.length > 4 ? `All ${coming.length}` : 'All dates',
      }}
    >
      {error ? (
        failed
      ) : !data ? (
        <Skeleton className="h-40" />
      ) : coming.length ? (
        <ul className="flex flex-col gap-3">
          {coming.slice(0, 4).map((d) => (
            <DateRow key={`${d.source}-${d.itemId}-${d.dueOn}`} date={d} />
          ))}
        </ul>
      ) : (
        <Blank to={paths.dashboardDates} label="Add a date">
          Deadlines of your applications and saved programmes appear here, next to your own dates.
        </Blank>
      )}
    </Panel>
  )
}

export function ApplicationProgress() {
  const { data, error } = useApplications()
  const next = data?.filter((a) => stageOf(a.status) !== 'decided').slice(0, 3) ?? []
  return (
    <Panel
      id="applications"
      title="Applications"
      more={data?.length ? { to: paths.dashboardApplications, label: 'See all' } : undefined}
    >
      {error ? (
        failed
      ) : !data ? (
        <Skeleton className="h-40" />
      ) : !data.length ? (
        <Blank to={newApplicationUrl()} label="Add an application">
          Track each application from the first document to the answer.
        </Blank>
      ) : (
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
          <dl className="grid grid-cols-3 gap-3 text-center">
            {STAGES.map((s) => (
              <div key={s.value} className="flex flex-col-reverse rounded-xl bg-surface py-3">
                <dt className="text-xs text-ink-secondary">{s.title}</dt>
                <dd className="text-2xl font-bold text-ink tabular-nums">
                  {data.filter((a) => stageOf(a.status) === s.value).length}
                </dd>
              </div>
            ))}
          </dl>
          {next.length > 0 && (
            <ul className="divide-y divide-line">
              {next.map((a) => {
                const ready = a.documents.filter((d) => d.done).length
                const deadline =
                  a.deadline && stageOf(a.status) === 'open'
                    ? describeApplicationDeadline(a.deadline)
                    : null
                return (
                  <li key={a.id} className="py-3 last:pb-0">
                    <Link
                      to={paths.dashboardApplication(a.id)}
                      className="font-semibold break-words text-ink hover:text-primary hover:underline"
                    >
                      {a.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      {[
                        a.university,
                        statusLabel(a.status),
                        a.documents.length > 0 &&
                          `${ready} of ${a.documents.length} documents ready`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {deadline && (
                      <p
                        className={cn(
                          'mt-0.5 text-sm',
                          deadline.urgent ? 'font-semibold text-warning' : 'text-ink-secondary',
                        )}
                      >
                        {deadline.text}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Panel>
  )
}

const KIND: Record<SavedKind, { icon: LucideIcon; path: (slug: string) => string; label: string }> =
  {
    programmes: { icon: BookOpen, path: paths.programme, label: 'Programme' },
    universities: { icon: Building2, path: paths.university, label: 'University' },
    scholarships: { icon: HandCoins, path: paths.scholarship, label: 'Scholarship' },
  }

/** The last things saved, and every saved scholarship with its closing date. */
export function RecentlySaved() {
  const { data, error } = useSaved()
  const { data: dates } = useDates()
  if (error) return failed
  if (!data) return <Skeleton className="h-40" />
  const kinds = Object.keys(KIND) as SavedKind[]
  const total = kinds.reduce((n, k) => n + data[k].length, 0)
  const recent = kinds
    .flatMap((kind) => data[kind].flatMap((i) => (i.record ? [{ ...i, ...i.record, kind }] : [])))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    .slice(0, 6)
  const scholarships = data.scholarships.flatMap((i) =>
    i.record ? [{ id: i.id, ...i.record }] : [],
  )
  return (
    <>
      <Panel
        id="recent"
        title="Recently saved"
        more={total ? { to: paths.dashboardSaved, label: `See all ${total}` } : undefined}
      >
        {recent.length ? (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((i) => {
              const { icon: Icon, path, label } = KIND[i.kind]
              return (
                <li key={i.id}>
                  <Link
                    to={path(i.slug)}
                    className="flex h-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-lavender text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {i.name}
                      </span>
                      <span className="block truncate text-xs text-ink-secondary">
                        {[label, i.detail].filter(Boolean).join(', ')}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <Blank to={paths.programmes} label="Explore programmes">
            Choose the heart on a university, programme or scholarship to keep it here.
          </Blank>
        )}
      </Panel>
      {scholarships.length > 0 && (
        <Panel
          id="scholarships"
          title="Saved scholarships"
          more={{ to: `${paths.dashboardSaved}?tab=scholarships`, label: 'See all' }}
        >
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5 shadow-soft">
            {scholarships.slice(0, 5).map((s) => {
              const closes = dates?.find((d) => d.source === 'scholarship' && d.itemId === s.id)
              return (
                <li
                  key={s.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3"
                >
                  <Link
                    to={paths.scholarship(s.slug)}
                    className="min-w-0 font-semibold break-words text-ink hover:text-primary hover:underline"
                  >
                    {s.name}
                  </Link>
                  <span className="text-sm text-ink-secondary">
                    {!closes
                      ? 'No deadline on record'
                      : daysUntil(closes.dueOn) < 0
                        ? `Closed ${formatDate(closes.dueOn)}`
                        : `Closes ${formatDate(closes.dueOn)}`}
                  </span>
                </li>
              )
            })}
          </ul>
        </Panel>
      )}
    </>
  )
}

const ACTIONS: readonly { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Find programmes', to: paths.programmes, icon: Search },
  { label: 'Add an application', to: newApplicationUrl(), icon: ClipboardPlus },
  { label: 'Work out costs', to: paths.costCalculator, icon: Calculator },
  { label: 'Compare options', to: paths.compare, icon: GitCompareArrows },
]

/** How far the student has come, from what they have actually done. */
export function Journey({ profileStarted }: { profileStarted: boolean }) {
  const { data: saved } = useSaved()
  const { data: comparisons } = useComparisons()
  const { data: applications } = useApplications()
  const { data: dates } = useDates()
  const savedCount = saved
    ? saved.universities.length + saved.programmes.length + saved.scholarships.length
    : null
  const sent = applications?.filter((a) => stageOf(a.status) !== 'open').length ?? 0
  const steps = [
    { label: 'Tell us your goals', done: profileStarted, to: paths.dashboardProfile },
    { label: 'Save options', done: Boolean(savedCount), to: paths.programmes },
    { label: 'Compare', done: Boolean(comparisons?.length), to: paths.compare },
    { label: 'Track applications', done: Boolean(applications?.length), to: newApplicationUrl() },
    { label: 'Apply', done: sent > 0, to: paths.dashboardApplications },
  ]
  const current = steps.findIndex((s) => !s.done)
  const coming = dates?.filter((d) => daysUntil(d.dueOn) >= 0).length
  const stats = [
    { label: 'Saved', value: savedCount, icon: Heart, to: paths.dashboardSaved },
    { label: 'Comparisons', value: comparisons?.length, icon: GitCompareArrows, to: paths.compare },
    {
      label: 'Applications',
      value: applications?.length,
      icon: ClipboardList,
      to: paths.dashboardApplications,
    },
    { label: 'Dates coming up', value: coming, icon: CalendarClock, to: paths.dashboardDates },
  ]
  return (
    <section
      aria-labelledby="journey-title"
      className="rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-7"
    >
      <h2 id="journey-title" className="text-lg font-bold tracking-tight text-ink">
        Your journey
      </h2>
      <ol className="mt-5 grid grid-cols-5 gap-1">
        {steps.map((s, i) => {
          const now = i === current
          return (
            <li key={s.label} className="relative flex flex-col items-center text-center">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2',
                    s.done || now ? 'bg-primary/60' : 'bg-line',
                  )}
                />
              )}
              <Link
                to={s.to}
                className={cn(
                  'relative z-10 inline-flex size-8 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors',
                  s.done
                    ? 'border-primary bg-primary text-white'
                    : now
                      ? 'border-primary bg-white text-primary'
                      : 'border-line bg-white text-ink-secondary hover:border-primary/40',
                )}
              >
                {s.done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                <span className="sr-only">
                  {s.label}: {s.done ? 'done' : now ? 'next step' : 'to do'}
                </span>
              </Link>
              <span
                aria-hidden="true"
                className={cn(
                  'mt-2 text-[0.6875rem] leading-tight font-medium sm:text-xs',
                  s.done || now ? 'text-ink' : 'text-ink-secondary',
                )}
              >
                {s.label}
              </span>
            </li>
          )
        })}
      </ol>
      <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, to }) => (
          <li key={label}>
            <Link
              to={to}
              className="flex h-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 transition-colors hover:bg-lavender-soft"
            >
              <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-xl font-bold text-ink tabular-nums">
                  {value ?? '-'}
                </span>
                <span className="block truncate text-xs text-ink-secondary">{label}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function QuickActions() {
  return (
    <nav aria-label="Quick actions">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ACTIONS.map(({ label, to, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex h-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3.5 text-sm font-semibold text-ink shadow-soft transition-[box-shadow,border-color,color] hover:border-primary/25 hover:text-primary hover:shadow-lift"
            >
              <Icon className="size-[1.1rem] shrink-0 text-primary" aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
