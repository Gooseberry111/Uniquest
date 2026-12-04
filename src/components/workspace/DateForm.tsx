import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { DATE_KINDS } from '@/features/workspace/labels'
import { useApplications, useDeleteOwnDate, useSaveOwnDate } from '@/features/workspace/queries'
import type { DateKind, OwnDate } from '@/features/workspace/types'
import { cn } from '@/lib/utils'
import { ReminderPicker } from './ReminderPicker'

/** Add a date of your own, or change one. */
export function DateForm({
  date,
  applicationId = null,
  onClose,
}: {
  date?: OwnDate
  /** Belongs to this application, so there is nothing to choose. */
  applicationId?: string | null
  onClose: () => void
}) {
  const { data: applications } = useApplications()
  const save = useSaveOwnDate()
  const remove = useDeleteOwnDate()
  const [v, setV] = useState({
    kind: date?.kind ?? (applicationId ? 'interview' : 'english_test'),
    title: date?.title ?? '',
    dueOn: date?.dueOn ?? '',
    notes: date?.notes ?? '',
    applicationId: date?.applicationId ?? applicationId,
    remindDays: date?.remindDays ?? null,
  })
  const [tried, setTried] = useState(false)
  const set = (change: Partial<typeof v>) => setV({ ...v, ...change })
  const kind = DATE_KINDS.find((k) => k.value === v.kind)!
  const validDate = v.dueOn >= '2020-01-01' && v.dueOn <= '2100-12-31'
  const error = save.error ?? remove.error

  return (
    <form
      noValidate
      className="flex flex-col gap-5 rounded-2xl border border-primary/25 bg-lavender-soft/50 p-4 sm:p-5"
      aria-label={date ? `Change ${date.title}` : 'New date'}
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (!validDate) return
        save.mutate(
          {
            ...v,
            id: date?.id ?? null,
            title: v.title.trim() || kind.label,
            notes: v.notes.trim() || null,
            done: date?.done ?? false,
          },
          { onSuccess: onClose },
        )
      }}
    >
      {/* Inside an application there is less room. */}
      <div className={cn('grid gap-5 sm:grid-cols-2', applicationId && 'xl:grid-cols-1')}>
        <Field label="What is it?">
          <NativeSelect value={v.kind} onChange={(e) => set({ kind: e.target.value as DateKind })}>
            {DATE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Date" error={tried && !validDate ? 'Choose a date' : undefined}>
          <Input
            type="date"
            min="2020-01-01"
            max="2100-12-31"
            value={v.dueOn}
            onChange={(e) => set({ dueOn: e.target.value })}
          />
        </Field>
        <Field label="Name" optional>
          <Input
            placeholder={kind.example}
            maxLength={200}
            value={v.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
        {applicationId === null && Boolean(applications?.length) && (
          <Field label="For an application" optional>
            <NativeSelect
              value={v.applicationId ?? ''}
              onChange={(e) => set({ applicationId: e.target.value || null })}
            >
              <option value="">None</option>
              {applications!.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}, {a.university}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
      </div>
      <Field label="Notes" optional>
        <Textarea
          maxLength={1000}
          placeholder="Time, place, link"
          className="min-h-20"
          value={v.notes}
          onChange={(e) => set({ notes: e.target.value })}
        />
      </Field>
      <ReminderPicker value={v.remindDays} onChange={(remindDays) => set({ remindDays })} />
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" loading={save.isPending}>
          {date ? 'Save date' : 'Add date'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        {date && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-danger hover:bg-danger-soft hover:text-danger"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm('Delete this date?'))
                remove.mutate(date.id, { onSuccess: onClose })
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  )
}
