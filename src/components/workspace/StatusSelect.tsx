import { NativeSelect } from '@/components/ui/native-select'
import { STATUSES, stageOf } from '@/features/workspace/labels'
import { useUpdateApplication } from '@/features/workspace/queries'
import type { Application, ApplicationStatus } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { notify } from '@/lib/notice'

const tone = (s: ApplicationStatus) =>
  s === 'offer' || s === 'accepted'
    ? 'border-success/25 bg-success-soft text-success'
    : s === 'rejected' || s === 'withdrawn'
      ? 'bg-surface text-ink-secondary'
      : stageOf(s) === 'sent'
        ? 'border-info/20 bg-info-soft text-info'
        : 'border-primary/20 bg-lavender text-primary'

/** Where an application stands. Saved as soon as it changes. */
export function StatusSelect({
  application: a,
  className,
}: {
  application: Application
  className?: string
}) {
  const update = useUpdateApplication()
  // Shows the new status while it is being saved.
  const wanted = update.isPending ? update.variables.change : null
  const status = wanted && 'status' in wanted ? wanted.status : a.status
  return (
    <NativeSelect
      aria-label={`Status of ${a.title}`}
      value={status}
      disabled={update.isPending}
      onChange={(e) =>
        update.mutate(
          { id: a.id, change: { status: e.target.value as ApplicationStatus } },
          { onError: (error) => notify({ text: error.message, tone: 'error' }) },
        )
      }
      wrapperClassName={className}
      className={cn('h-10 text-sm font-semibold', tone(status))}
    >
      {STATUSES.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </NativeSelect>
  )
}
