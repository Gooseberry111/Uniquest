import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  ClipboardList,
  FileText,
  HandCoins,
  RefreshCw,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { FormActions } from '@/components/student/FormActions'
import { RemindDays } from '@/components/workspace/ReminderPicker'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/choice'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { accountLabel, useAuth } from '@/features/authentication/auth-context'
import {
  dateLink,
  daysUntil,
  describeDays,
  describeReminders,
  nextReminder,
} from '@/features/workspace/labels'
import {
  useDates,
  useEmailsAvailable,
  useMarkNotifications,
  useNotifications,
  usePreferences,
  useSavePreferences,
} from '@/features/workspace/queries'
import type {
  AppNotification,
  NotificationKind,
  NotificationPreferences,
} from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { formatDate } from '@/utils/format'

const ICON: Record<NotificationKind, LucideIcon> = {
  application: ClipboardList,
  document: FileText,
  date: CalendarClock,
  scholarship: HandCoins,
  programme: BookOpen,
  update: RefreshCw,
  profile: UserRound,
}

function Item({ notification: n }: { notification: AppNotification }) {
  const { mutate } = useMarkNotifications()
  const Icon = ICON[n.kind]
  return (
    <li
      className={cn(
        'relative flex items-start gap-3 rounded-2xl border bg-white py-4 pr-2 pl-4 shadow-soft sm:gap-4',
        n.read ? 'border-line' : 'border-primary/30',
      )}
    >
      <span
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
          n.read ? 'bg-surface text-ink-secondary' : 'bg-lavender text-primary',
        )}
      >
        <Icon className="size-[1.1rem]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('break-words text-ink', n.read ? 'font-medium' : 'font-bold')}>
          <Link
            to={n.link}
            onClick={() => !n.read && mutate({ ids: [n.id], change: 'read' })}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[''] hover:text-primary focus-visible:after:outline-2 focus-visible:after:outline-primary"
          >
            {!n.read && <span className="sr-only">New: </span>}
            {n.title}
          </Link>
        </p>
        {n.body && <p className="mt-0.5 text-sm break-words text-ink-secondary">{n.body}</p>}
        <p className="mt-1.5 text-xs text-ink-secondary">
          {formatDate(n.createdAt)}
          {n.dueOn && daysUntil(n.dueOn) >= 0 && (
            <span className="ml-2 font-medium text-warning">
              {describeDays(daysUntil(n.dueOn))}
            </span>
          )}
        </p>
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Remove: ${n.title}`}
        title="Remove"
        className="relative z-10"
        onClick={() => mutate({ ids: [n.id], change: 'dismissed' })}
      >
        <X aria-hidden="true" />
      </Button>
    </li>
  )
}

function List() {
  const { data, error, isPending, refetch } = useNotifications()
  const { mutate } = useMarkNotifications()
  if (isPending) return <Skeleton className="h-64 rounded-[1.25rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t load your notifications"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  if (!data.length)
    return (
      <EmptyState
        icon={Bell}
        titleAs="h2"
        title="Nothing new"
        description="We remind you here before your deadlines, and tell you when one changes."
        className="bg-white"
      />
    )
  const unread = data.filter((n) => !n.read).map((n) => n.id)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary" role="status">
          {unread.length ? `${unread.length} new` : 'All read'}
        </p>
        {unread.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => mutate({ ids: unread, change: 'read' })}>
            <CheckCheck aria-hidden="true" />
            Mark all as read
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {data.map((n) => (
          <Item key={n.id} notification={n} />
        ))}
      </ul>
    </div>
  )
}

/** What will be reminded of next, worked out from the dates and the choices below. */
function Scheduled() {
  const { data } = useDates()
  const next = (data ?? [])
    .flatMap((d) => {
      const on = nextReminder(d)
      return on ? [{ date: d, on }] : []
    })
    .sort((a, b) => a.on.localeCompare(b.on))
  if (!next.length) return null
  return (
    <section aria-labelledby="scheduled-title">
      <h2 id="scheduled-title" className="text-lg font-bold tracking-tight text-ink">
        Next reminders
      </h2>
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white px-4 shadow-soft">
        {next.slice(0, 6).map(({ date: d, on }) => (
          <li
            key={`${d.source}-${d.itemId}-${d.dueOn}`}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3 text-sm"
          >
            <Link
              to={dateLink(d) ?? paths.dashboardDates}
              className="min-w-0 font-semibold break-words text-ink hover:text-primary hover:underline"
            >
              {d.title}
            </Link>
            <span className="text-ink-secondary">
              On {formatDate(on)}, due {formatDate(d.dueOn)}
            </span>
          </li>
        ))}
      </ul>
      {next.length > 6 && (
        <p className="mt-2 text-sm text-ink-secondary">And {next.length - 6} more after that.</p>
      )}
    </section>
  )
}

const SWITCHES: readonly {
  key: Exclude<keyof NotificationPreferences, 'remindDays' | 'email'>
  label: string
  description: string
}[] = [
  {
    key: 'applications',
    label: 'Applications and my own dates',
    description: 'Deadlines, documents, tests and interviews',
  },
  {
    key: 'programmes',
    label: 'Saved programmes',
    description: 'Before applications close, until you track an application',
  },
  { key: 'scholarships', label: 'Saved scholarships', description: 'Before they close' },
  {
    key: 'updates',
    label: 'Changed deadlines',
    description: 'When the deadline on record for one of your applications changes',
  },
  {
    key: 'profile',
    label: 'Profile',
    description: 'One reminder if something important is missing',
  },
]

function Preferences({ initial }: { initial: NotificationPreferences }) {
  const { user } = useAuth()
  const { data: emails } = useEmailsAvailable()
  const save = useSavePreferences()
  const [v, setV] = useState(initial)
  const [saved, setSaved] = useState(false)
  const set = (change: Partial<NotificationPreferences>) => {
    setV({ ...v, ...change })
    setSaved(false)
  }
  return (
    <form
      className="flex flex-col gap-7"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(v, { onSuccess: () => setSaved(true) })
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-semibold text-ink">What to tell you about</legend>
        {SWITCHES.map((s) => (
          <Checkbox
            key={s.key}
            label={s.label}
            description={s.description}
            checked={v[s.key]}
            onChange={(e) => set({ [s.key]: e.target.checked })}
          />
        ))}
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-ink">Your usual reminders</legend>
        <p className="mt-1 mb-3 text-[0.8125rem] text-ink-secondary">
          {describeReminders(v.remindDays)}. You can choose differently for each date.
        </p>
        <RemindDays value={v.remindDays} onChange={(remindDays) => set({ remindDays })} />
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">Email</legend>
        {emails || v.email ? (
          <Checkbox
            label="Email me my reminders"
            description={`At most one email a day, to ${accountLabel(user).email}. Every email has a link to stop them.`}
            checked={v.email}
            onChange={(e) => set({ email: e.target.checked })}
          />
        ) : (
          <p className="text-sm text-ink-secondary">
            Reminder emails aren’t available yet. Your reminders appear on this page.
          </p>
        )}
      </fieldset>
      <FormActions
        submitLabel="Save choices"
        saving={save.isPending}
        saved={saved}
        error={save.error?.message}
      />
    </form>
  )
}

export default function NotificationsPage() {
  const { preferences, isPending, error } = usePreferences()
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10">
      <title>Notifications | Uniquest</title>
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Notifications</h1>
        <List />
      </div>
      <Scheduled />
      <section
        aria-labelledby="choices-title"
        className="rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8"
      >
        <h2 id="choices-title" className="mb-6 text-xl font-bold tracking-tight text-ink">
          Your choices
        </h2>
        {isPending ? (
          <Skeleton className="h-64" />
        ) : error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error.message}
          </p>
        ) : (
          <Preferences initial={preferences} />
        )}
      </section>
    </div>
  )
}
