import { useId } from 'react'
import { ChipToggle } from '@/components/ui/choice'
import { describeReminders, REMIND_DAYS } from '@/features/workspace/labels'
import { usePreferences } from '@/features/workspace/queries'

const chip = (days: number) =>
  days === 0 ? 'On the day' : `${days} ${days === 1 ? 'day' : 'days'} before`

/** Which days before a date to be reminded. */
export function RemindDays({
  value,
  onChange,
}: {
  value: readonly number[]
  onChange: (days: number[]) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {REMIND_DAYS.map((d) => (
        <ChipToggle
          key={d}
          pressed={value.includes(d)}
          onPressedChange={(on) => onChange(on ? [...value, d] : value.filter((x) => x !== d))}
        >
          {chip(d)}
        </ChipToggle>
      ))}
    </div>
  )
}

/** Reminders for one date: the student's usual ones, or a choice of its own. */
export function ReminderPicker({
  value,
  onChange,
}: {
  /** Null means the usual ones. */
  value: readonly number[] | null
  onChange: (days: number[] | null) => void
}) {
  const id = useId()
  const { preferences } = usePreferences()
  const off = !preferences.applications
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-3">
      <p id={id} className="text-sm leading-none font-medium text-ink">
        Reminders
      </p>
      <div className="flex flex-wrap gap-2">
        <ChipToggle pressed={value === null} onPressedChange={() => onChange(null)}>
          My usual
        </ChipToggle>
        <ChipToggle
          pressed={value !== null}
          onPressedChange={() => value === null && onChange([...preferences.remindDays])}
        >
          Choose for this one
        </ChipToggle>
      </div>
      {value !== null && <RemindDays value={value} onChange={onChange} />}
      <p className="text-[0.8125rem] text-ink-secondary">
        {off
          ? 'You have switched these reminders off under Notifications.'
          : `${describeReminders(value ?? preferences.remindDays)}.`}
      </p>
    </div>
  )
}
