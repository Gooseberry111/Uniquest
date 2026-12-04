import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { MONTHS } from '@/constants/catalog'
import { isoDay } from '@/features/workspace/labels'
import { fromIntake, intakeLabel, type Intake } from '@/features/workspace/schedule'
import { cn } from '@/lib/utils'
import type { ApplicationSchedule } from '@/services/workspace'
import { formatDate } from '@/utils/format'
import { ReminderPicker } from './ReminderPicker'

/** When studies start, by when to apply, and when to be reminded. */
export function ScheduleFields({
  intakes,
  value: v,
  onChange,
}: {
  intakes: readonly Intake[]
  value: ApplicationSchedule
  onChange: (next: ApplicationSchedule) => void
}) {
  const set = (change: Partial<ApplicationSchedule>) => onChange({ ...v, ...change })
  const intake = intakes.find((i) => i.id === v.intakeId)
  const year = Number(isoDay().slice(0, 4))
  const years = [...new Set([...Array.from({ length: 6 }, (_, n) => year + n), v.year ?? year])]
  const official = intake?.applicationDeadline ?? null
  const passed = v.deadline !== null && v.deadline < isoDay()
  return (
    <div className="flex flex-col gap-5">
      {intakes.length > 0 && (
        <Field label="Intake">
          <NativeSelect
            value={v.intakeId ?? ''}
            onChange={(e) => {
              const next = intakes.find((i) => i.id === e.target.value)
              set(next ? fromIntake(next) : { intakeId: null })
            }}
          >
            {intakes.map((i) => (
              <option key={i.id} value={i.id}>
                {intakeLabel(i)}
              </option>
            ))}
            <option value="">Another start</option>
          </NativeSelect>
        </Field>
      )}
      <div className={cn('grid gap-5', !intake && 'sm:grid-cols-2')}>
        {!intake && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start month" optional>
              <NativeSelect
                value={v.month ?? ''}
                onChange={(e) => set({ month: Number(e.target.value) || null })}
              >
                <option value="">Not sure</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Year" optional>
              <NativeSelect
                value={v.year ?? ''}
                onChange={(e) => set({ year: Number(e.target.value) || null })}
              >
                <option value="">Not sure</option>
                {years.sort().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
        )}
        <Field
          label="Application deadline"
          optional
          className={cn(intake && 'sm:max-w-xs')}
          hint={
            official && v.deadline === official
              ? 'From our records. Confirm it on the official page.'
              : official
                ? `Our records say ${formatDate(official)}.`
                : 'Look it up on the official page.'
          }
        >
          <Input
            type="date"
            min="2020-01-01"
            max="2100-12-31"
            value={v.deadline ?? ''}
            onChange={(e) => set({ deadline: e.target.value || null })}
          />
        </Field>
      </div>
      {passed && (
        <p className="text-sm font-medium text-warning">This deadline has already passed.</p>
      )}
      {v.deadline && (
        <ReminderPicker value={v.remindDays} onChange={(remindDays) => set({ remindDays })} />
      )}
    </div>
  )
}
