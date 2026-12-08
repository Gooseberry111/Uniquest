import { BadgeCheck, Bot, Mail, Scale } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { AdminPageHeader, Panel, RoleOnly } from '@/components/admin/AdminPage'
import { formatDateTime } from '@/features/admin/labels'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { FormActions } from '@/components/student/FormActions'
import { Checkbox } from '@/components/ui/choice'
import { Skeleton } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  useEmailSetupStatus,
  usePlatformSettings,
  useSaveSetting,
} from '@/features/admin/platform-queries'
import { cn } from '@/lib/utils'
import type {
  AssistantSetting,
  EmailSetting,
  MatchingWeights,
  PlatformSettings,
  SettingKey,
} from '@/services/platform-admin'

const WEIGHTS: { key: keyof MatchingWeights; label: string; hint: string }[] = [
  { key: 'academic', label: 'Academic fit', hint: 'Grades and English against the requirements' },
  { key: 'financial', label: 'Money', hint: 'Tuition and living costs against the budget' },
  { key: 'programme', label: 'Subject', hint: 'How close the subject is' },
  { key: 'country', label: 'Country', hint: 'Preferred countries' },
  { key: 'other', label: 'Other preferences', hint: 'Language, study mode and similar' },
]

/** Whole numbers as typed; '' while a box is empty. */
const toNumber = (text: string) => (text.trim() === '' ? Number.NaN : Number(text))

function SettingForm<K extends SettingKey>({
  settingKey,
  value,
  updatedAt,
  check,
  submitLabel = 'Save',
  children,
}: {
  settingKey: K
  value: PlatformSettings[K]
  updatedAt: string | undefined
  /** A message when the value can't be saved yet; the database checks again. */
  check?: () => string | null
  submitLabel?: string
  children: ReactNode
}) {
  const save = useSaveSetting(settingKey)
  const [saved, setSaved] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onChange={() => {
        setSaved(false)
        setProblem(null)
      }}
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        const message = check?.() ?? null
        setProblem(message)
        if (message) return
        save.mutate(value, { onSuccess: () => setSaved(true) })
      }}
    >
      {children}
      <FormActions
        submitLabel={submitLabel}
        saving={save.isPending}
        saved={saved}
        error={problem ?? save.error?.message}
        actions={
          updatedAt && (
            <span className="text-xs text-ink-secondary">
              Last changed {formatDateTime(updatedAt)}
            </span>
          )
        }
      />
    </form>
  )
}

function Weights({ initial, updatedAt }: { initial: MatchingWeights; updatedAt?: string }) {
  const [text, setText] = useState(() =>
    Object.fromEntries(WEIGHTS.map((w) => [w.key, String(initial[w.key])])),
  )
  const value = Object.fromEntries(
    WEIGHTS.map((w) => [w.key, toNumber(text[w.key] ?? '')]),
  ) as unknown as MatchingWeights
  const total = WEIGHTS.reduce((n, w) => n + (Number.isFinite(value[w.key]) ? value[w.key] : 0), 0)
  return (
    <SettingForm
      settingKey="matching_weights"
      value={value}
      updatedAt={updatedAt}
      check={() =>
        WEIGHTS.some((w) => !Number.isInteger(value[w.key]) || value[w.key] < 0)
          ? 'Each weight must be a whole number of at least 0.'
          : total !== 100
            ? `The weights add up to ${total}. They must add up to 100.`
            : null
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {WEIGHTS.map((w) => (
          <Field key={w.key} label={w.label} hint={w.hint}>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={text[w.key]}
              onChange={(e) => setText({ ...text, [w.key]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <p
        role="status"
        className={cn('text-sm font-semibold', total === 100 ? 'text-success' : 'text-warning')}
      >
        Total {total} of 100
      </p>
    </SettingForm>
  )
}

function MaxAge({ initial, updatedAt }: { initial: number; updatedAt?: string }) {
  const [text, setText] = useState(String(initial))
  const days = toNumber(text)
  return (
    <SettingForm
      settingKey="verification_max_age_days"
      value={days}
      updatedAt={updatedAt}
      check={() =>
        !Number.isInteger(days) || days < 30 || days > 1095
          ? 'Choose a whole number of days between 30 and 1095.'
          : null
      }
    >
      <Field
        label="Days before a verified record is due for checking"
        hint="Older records show “Verification due” to students and appear in the data quality report."
        className="max-w-sm"
      >
        <Input
          type="number"
          inputMode="numeric"
          min={30}
          max={1095}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
    </SettingForm>
  )
}

function NumberField({
  label,
  hint,
  value,
  onChange,
  max,
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  max: number
}) {
  return (
    <Field label={label} hint={hint}>
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

function Assistant({ initial, updatedAt }: { initial: AssistantSetting; updatedAt?: string }) {
  const [enabled, setEnabled] = useState(initial.enabled)
  const [limits, setLimits] = useState({
    per_minute: String(initial.per_minute),
    per_student_per_day: String(initial.per_student_per_day),
    total_per_day: String(initial.total_per_day),
  })
  const value: AssistantSetting = {
    enabled,
    per_minute: toNumber(limits.per_minute),
    per_student_per_day: toNumber(limits.per_student_per_day),
    total_per_day: toNumber(limits.total_per_day),
  }
  const within = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max
  return (
    <SettingForm
      settingKey="assistant"
      value={value}
      updatedAt={updatedAt}
      check={() =>
        !within(value.per_minute, 60)
          ? 'Messages a minute must be a whole number from 1 to 60.'
          : !within(value.per_student_per_day, 1000)
            ? 'Messages per student a day must be a whole number from 1 to 1000.'
            : !within(value.total_per_day, 100000)
              ? 'Messages a day in total must be a whole number from 1 to 100000.'
              : null
      }
    >
      <Checkbox
        checked={enabled}
        onChange={(e) => setEnabled(e.target.checked)}
        label="Turn the assistant on"
        description="Needs the assistant Edge Function deployed with its OpenAI key. Turning it off takes effect at once; the guided questions always work."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <NumberField
          label="Messages a minute, per student"
          value={limits.per_minute}
          onChange={(v) => setLimits({ ...limits, per_minute: v })}
          max={60}
        />
        <NumberField
          label="Messages a day, per student"
          value={limits.per_student_per_day}
          onChange={(v) => setLimits({ ...limits, per_student_per_day: v })}
          max={1000}
        />
        <NumberField
          label="Messages a day, everyone together"
          hint="Caps what the assistant can cost in a day."
          value={limits.total_per_day}
          onChange={(v) => setLimits({ ...limits, total_per_day: v })}
          max={100000}
        />
      </div>
    </SettingForm>
  )
}

function SetupLine({ ok, label, missing }: { ok: boolean | null; label: string; missing: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <span
        aria-hidden="true"
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          ok ? 'bg-success' : ok === null ? 'bg-ink-muted' : 'bg-warning',
        )}
      />
      <span>
        <span className="font-semibold text-ink">{label}:</span>{' '}
        <span className={ok ? 'text-success' : ok === null ? 'text-ink-secondary' : 'text-warning'}>
          {ok ? 'ready' : ok === null ? 'can’t be checked from here' : missing}
        </span>
      </span>
    </li>
  )
}

function Emails({ initial, updatedAt }: { initial: EmailSetting; updatedAt?: string }) {
  const [value, setValue] = useState(initial)
  const status = useEmailSetupStatus()
  return (
    <SettingForm
      settingKey="notification_emails"
      value={{ ...value, from: value.from.trim(), site_url: value.site_url.trim() }}
      updatedAt={updatedAt}
      check={() =>
        value.enabled && (!value.from.trim() || !value.site_url.trim())
          ? 'Fill in the sender and the site address before turning emails on.'
          : null
      }
    >
      {status.data && (
        <ul className="flex flex-col gap-1.5 rounded-2xl bg-surface px-4 py-3">
          <SetupLine
            ok={status.data.key_stored}
            label="Resend API key in the vault"
            missing="not stored yet, add it as resend_api_key"
          />
          <SetupLine
            ok={status.data.schedule_active}
            label="Daily schedule"
            missing="not running, see the Phase 7 notes in docs/PROGRESS.md"
          />
        </ul>
      )}
      <Checkbox
        checked={value.enabled}
        onChange={(e) => setValue({ ...value, enabled: e.target.checked })}
        label="Send reminder emails"
        description="Students choose which reminders they get by email. In-app notifications work either way."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Sender"
          hint="An address on a domain verified in Resend, such as Uniquest <hello@yourdomain.com>"
        >
          <Input
            value={value.from}
            maxLength={200}
            onChange={(e) => setValue({ ...value, from: e.target.value })}
          />
        </Field>
        <Field label="Site address" hint="Links in emails open here, such as https://uniquest.app">
          <Input
            type="url"
            value={value.site_url}
            maxLength={200}
            onChange={(e) => setValue({ ...value, site_url: e.target.value })}
          />
        </Field>
      </div>
    </SettingForm>
  )
}

function Settings() {
  const { data, isPending, error, refetch } = usePlatformSettings()
  if (isPending)
    return (
      <div className="flex flex-col gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-[1.25rem]" />
        ))}
      </div>
    )
  if (error) return <DataErrorState error={error} onRetry={() => void refetch()} />
  return (
    <>
      <Panel
        id="weights"
        title="Match score"
        description="How much each part counts towards a programme’s match score. Eligibility is worked out separately and never changes with these."
        icon={Scale}
      >
        <Weights initial={data.matching_weights} updatedAt={data.updatedAt.matching_weights} />
      </Panel>
      <Panel
        id="verification"
        title="Verification"
        description="How long a verified record stays current."
        icon={BadgeCheck}
      >
        <MaxAge
          initial={data.verification_max_age_days}
          updatedAt={data.updatedAt.verification_max_age_days}
        />
      </Panel>
      <Panel
        id="assistant"
        title="Assistant"
        description="The chat that turns what a student writes into a search. It never invents facts: results come from the catalogue."
        icon={Bot}
      >
        <Assistant initial={data.assistant} updatedAt={data.updatedAt.assistant} />
      </Panel>
      <Panel
        id="emails"
        title="Reminder emails"
        description="Deadline and status reminders sent each morning through Resend."
        icon={Mail}
      >
        <Emails initial={data.notification_emails} updatedAt={data.updatedAt.notification_emails} />
      </Panel>
    </>
  )
}

export default function SettingsPage() {
  return (
    <RoleOnly role="admin" title="Settings">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <title>Settings | Uniquest admin</title>
        <AdminPageHeader
          eyebrow="Platform"
          title="Settings"
          description="Each change applies to the whole site at once and is written to the activity log."
        />
        <Settings />
      </div>
    </RoleOnly>
  )
}
