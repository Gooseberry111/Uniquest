import {
  BookOpen,
  CalendarClock,
  Check,
  ClipboardList,
  FileText,
  HandCoins,
  Languages,
  MessagesSquare,
  Pencil,
  Send,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { dateLink, daysUntil, describeDays } from '@/features/workspace/labels'
import { useOwnDates, useSaveOwnDate, useUpdateDocument } from '@/features/workspace/queries'
import type { DateKind, DateSource, WorkspaceDate } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { notify } from '@/lib/notice'
import { monthName } from '@/utils/format'
import { DateForm } from './DateForm'

const SOURCE: Record<Exclude<DateSource, 'date'>, { icon: LucideIcon; label: string }> = {
  application: { icon: ClipboardList, label: 'Application deadline' },
  document: { icon: FileText, label: 'Document to prepare' },
  scholarship: { icon: HandCoins, label: 'Saved scholarship closes' },
  programme: { icon: BookOpen, label: 'Saved programme closes' },
}
const KIND: Record<DateKind, { icon: LucideIcon; label: string }> = {
  english_test: { icon: Languages, label: 'English test' },
  interview: { icon: MessagesSquare, label: 'Interview or assessment' },
  follow_up: { icon: Send, label: 'Follow-up' },
  other: { icon: CalendarClock, label: 'Your date' },
}
const describe = (d: WorkspaceDate) =>
  d.source === 'date' ? KIND[d.kind ?? 'other'] : SOURCE[d.source]

export function DateRow({
  date: d,
  editable = false,
}: {
  date: WorkspaceDate
  editable?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const { data: own } = useOwnDates()
  const saveDate = useSaveOwnDate()
  const saveDocument = useUpdateDocument()
  const mine = d.source === 'date' ? own?.find((x) => x.id === d.itemId) : undefined
  const { icon: Icon, label } = describe(d)
  const days = daysUntil(d.dueOn)
  const link = dateLink(d)
  const [, month, day] = d.dueOn.split('-').map(Number) as [number, number, number]
  const onError = (error: Error) => notify({ text: error.message, tone: 'error' })
  const busy = saveDate.isPending || saveDocument.isPending

  if (editing && mine)
    return (
      <li>
        <DateForm date={mine} onClose={() => setEditing(false)} />
      </li>
    )
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-soft">
      <div
        className={cn(
          'flex w-12 shrink-0 flex-col items-center rounded-xl py-1.5',
          days < 0
            ? 'bg-surface text-ink-secondary'
            : days <= 7
              ? 'bg-warning-soft text-warning'
              : 'bg-lavender text-primary',
        )}
        aria-hidden="true"
      >
        <span className="text-lg leading-tight font-bold tabular-nums">{day}</span>
        <span className="text-[0.6875rem] font-semibold">{monthName(month).slice(0, 3)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words text-ink">
          {link ? (
            <Link to={link} className="hover:text-primary hover:underline">
              {d.title}
            </Link>
          ) : (
            d.title
          )}
        </p>
        <p className="mt-0.5 flex items-start gap-1.5 text-sm text-ink-secondary">
          <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {[label, d.detail].filter(Boolean).join(', ')}
          </span>
        </p>
        {mine?.notes && (
          <p className="mt-1 text-sm break-words whitespace-pre-line text-ink-secondary">
            {mine.notes}
          </p>
        )}
        <p
          className={cn(
            'mt-1 text-xs font-medium',
            days < 0 ? 'text-danger' : days <= 7 ? 'text-warning' : 'text-ink-secondary',
          )}
        >
          <span className="sr-only">
            {day} {monthName(month)}:{' '}
          </span>
          {describeDays(days)}
        </p>
      </div>
      {editable && (
        <div className="flex shrink-0 gap-1">
          {mine && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Change ${d.title}`}
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden="true" />
            </Button>
          )}
          {(mine || d.source === 'document') && (
            <Button
              size="icon-sm"
              variant="secondary"
              aria-label={`Mark ${d.title} as done`}
              title="Done"
              disabled={busy}
              onClick={() =>
                mine
                  ? saveDate.mutate({ ...mine, done: true }, { onError })
                  : saveDocument.mutate({ id: d.itemId, change: { done: true } }, { onError })
              }
            >
              <Check aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
    </li>
  )
}
