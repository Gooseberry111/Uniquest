import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { DURATION_OPTIONS, LANGUAGE_TEST_LABEL, MONTHS, REGIONS } from '@/constants/catalog'
import {
  useCountries,
  useCurrencies,
  useDegreeLevels,
  useSubjects,
} from '@/features/discovery/queries'
import { GRADING_SCALES, QUALIFICATIONS, TEST_RANGES, UK_CLASSES } from '@/features/student/grades'
import {
  academicSchema,
  academicToForm,
  budgetSchema,
  budgetToForm,
  EMPTY_SCORE,
  ENGLISH_STATUSES,
  englishSchema,
  englishToForm,
  goalsSchema,
  goalsToForm,
  INTAKE_YEARS,
  MAX_CHOICES,
  SCHOLARSHIP_NEEDS,
  type AcademicInput,
  type BudgetInput,
  type EnglishInput,
  type GoalsInput,
} from '@/features/student/schemas'
import type {
  AcademicRecord,
  GradingScale,
  StudentBudget,
  StudentEnglish,
  StudentGoals,
} from '@/features/student/types'
import { listNationalities } from '@/lib/flags'
import type { LanguageTest } from '@/types/catalog'
import { ChoiceChips } from './ChoiceChips'
import { FormActions, type ProfileFormProps } from './FormActions'

const NATIONALITIES = listNationalities()

function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ))
}

/** Submit handler shared by the four forms: save, then mark the form clean. */
function submitWith<In extends FieldValues, Out>(
  form: UseFormReturn<In, unknown, Out>,
  onSave: (values: Out) => Promise<void>,
) {
  return form.handleSubmit(async (values) => {
    try {
      await onSave(values)
      form.reset(form.getValues(), { keepIsSubmitSuccessful: true })
    } catch (e) {
      form.setError('root', {
        message: e instanceof Error ? e.message : 'We couldn’t save your changes.',
      })
    }
  })
}

const statusOf = <In extends FieldValues, Out>(form: UseFormReturn<In, unknown, Out>) => ({
  saving: form.formState.isSubmitting,
  saved: form.formState.isSubmitSuccessful && !form.formState.isDirty,
  error: form.formState.errors.root?.message,
})

export function GoalsForm({ initial, onSave, ...actions }: ProfileFormProps<StudentGoals>) {
  const form = useForm<GoalsInput, unknown, StudentGoals>({
    resolver: zodResolver(goalsSchema),
    defaultValues: goalsToForm(initial),
  })
  const { register, control, formState } = form
  const { errors } = formState
  const status = statusOf(form)
  const { data: levels = [] } = useDegreeLevels()
  const { data: subjects = [], isPending: subjectsPending } = useSubjects()
  const { data: countries = [], isPending: countriesPending } = useCountries()
  // Native selects can only show a value once its option exists.
  const ready = levels.length > 0

  return (
    <form onSubmit={submitWith(form, onSave)} noValidate className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Degree you want" required error={errors.degreeLevelId?.message}>
          <NativeSelect key={String(ready)} {...register('degreeLevelId')}>
            <option value="">Choose a degree</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Longest programme you’d consider">
          <NativeSelect {...register('maxDurationMonths')}>
            <option value="">Any length</option>
            {DURATION_OPTIONS.map((d) => (
              <option key={d.months} value={d.months}>
                {d.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Start month">
          <NativeSelect {...register('intakeMonth')}>
            <option value="">Any month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Start year">
          <NativeSelect {...register('intakeYear')}>
            <option value="">Not sure yet</option>
            {[
              ...new Set([...(initial.intakeYear ? [initial.intakeYear] : []), ...INTAKE_YEARS]),
            ].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Type of university">
          <NativeSelect {...register('institutionType')}>
            <option value="">Public or private</option>
            <option value="public">Public only</option>
            <option value="private">Private only</option>
          </NativeSelect>
        </Field>
      </div>
      <Controller
        control={control}
        name="subjectIds"
        render={({ field }) => (
          <ChoiceChips
            label="Subjects"
            hint="Broad areas include everything inside them."
            max={MAX_CHOICES}
            value={field.value}
            onChange={field.onChange}
            loading={subjectsPending}
            error={errors.subjectIds?.message}
            groups={[
              {
                name: 'Broad areas',
                options: subjects
                  .filter((s) => !s.parentId)
                  .map((s) => ({ id: s.id, label: s.name })),
              },
              {
                name: 'Specific subjects',
                options: subjects
                  .filter((s) => s.parentId)
                  .map((s) => ({ id: s.id, label: s.name })),
              },
            ]}
          />
        )}
      />
      <Controller
        control={control}
        name="countryIds"
        render={({ field }) => (
          <ChoiceChips
            label="Countries"
            hint="Leave empty if you’re open to anywhere."
            max={MAX_CHOICES}
            value={field.value}
            onChange={field.onChange}
            loading={countriesPending}
            error={errors.countryIds?.message}
            groups={REGIONS.map((region) => ({
              name: region,
              options: countries
                .filter((c) => c.region === region)
                .map((c) => ({ id: c.id, label: c.name, flag: c.iso2 })),
            }))}
          />
        )}
      />
      <FormActions {...actions} {...status} />
    </form>
  )
}

export function AcademicForm({
  initial,
  onSave,
  ...actions
}: Omit<ProfileFormProps<AcademicRecord>, 'initial'> & { initial: AcademicRecord | null }) {
  const form = useForm<AcademicInput, unknown, AcademicRecord>({
    resolver: zodResolver(academicSchema),
    defaultValues: academicToForm(initial),
  })
  const { register, control, formState, setValue } = form
  const { errors } = formState
  const status = statusOf(form)
  const scale = useWatch({ control, name: 'gradingScale' }) as GradingScale | ''
  const info = scale ? GRADING_SCALES[scale] : null

  return (
    <form onSubmit={submitWith(form, onSave)} noValidate className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label="Highest qualification"
          required
          hint="The one you have, or are finishing now."
          error={errors.qualificationLevel?.message}
        >
          <NativeSelect {...register('qualificationLevel')}>
            <option value="">Choose a qualification</option>
            <Options labels={QUALIFICATIONS} />
          </NativeSelect>
        </Field>
        <Field label="Year you finished or will finish" error={errors.graduationYear?.message}>
          <Input
            inputMode="numeric"
            placeholder="2026"
            maxLength={4}
            {...register('graduationYear')}
          />
        </Field>
        <Field label="Subject" error={errors.fieldOfStudy?.message} className="sm:col-span-2">
          <Input placeholder="For example Economics" {...register('fieldOfStudy')} />
        </Field>
        <Field
          label="How your grade is measured"
          hint="Scales differ between countries, so we never compare grades without this."
          error={errors.gradingScale?.message}
        >
          <NativeSelect
            {...register('gradingScale', {
              // A 4.2 means something different on every scale.
              onChange: () => setValue('grade', '', { shouldDirty: true }),
            })}
          >
            <option value="">Choose a scale</option>
            {Object.entries(GRADING_SCALES).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {scale === 'uk_honours' ? (
          <Field key="class" label="Your class" error={errors.grade?.message}>
            <NativeSelect {...register('grade')}>
              <option value="">Not known yet</option>
              <Options labels={UK_CLASSES} />
            </NativeSelect>
          </Field>
        ) : (
          <Field
            key="grade"
            label="Your grade"
            hint={info?.hint ?? 'Choose a scale first.'}
            error={errors.grade?.message}
          >
            <Input
              inputMode={info?.range ? 'decimal' : 'text'}
              disabled={!scale}
              {...register('grade')}
            />
          </Field>
        )}
      </div>
      <FormActions {...actions} {...status} />
    </form>
  )
}

export function EnglishForm({ initial, onSave, ...actions }: ProfileFormProps<StudentEnglish>) {
  const form = useForm<EnglishInput, unknown, StudentEnglish>({
    resolver: zodResolver(englishSchema),
    defaultValues: englishToForm(initial),
  })
  const { register, control, formState } = form
  const { errors } = formState
  const status = statusOf(form)
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'scores' })
  const [english, scores] = useWatch({ control, name: ['status', 'scores'] })

  return (
    <form onSubmit={submitWith(form, onSave)} noValidate className="flex flex-col gap-6">
      <Field label="Your English" required error={errors.status?.message} className="max-w-md">
        <NativeSelect
          {...register('status', {
            onChange: (e: { target: { value: string } }) =>
              replace(e.target.value === 'taken' ? [EMPTY_SCORE] : []),
          })}
        >
          <option value="">Choose one</option>
          <Options labels={ENGLISH_STATUSES} />
        </NativeSelect>
      </Field>
      {english === 'taken' && (
        <div className="flex flex-col gap-4">
          {fields.map((row, i) => {
            const [min, max] = TEST_RANGES[scores[i]?.test as LanguageTest] ?? [0, 1000]
            const e = errors.scores?.[i]
            return (
              <fieldset
                key={row.id}
                className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2"
              >
                <legend className="sr-only">Test {i + 1}</legend>
                <Field label="Test" error={e?.test?.message}>
                  <NativeSelect {...register(`scores.${i}.test`)}>
                    <Options labels={LANGUAGE_TEST_LABEL} />
                  </NativeSelect>
                </Field>
                <Field label="Date taken" error={e?.takenOn?.message}>
                  <Input type="date" {...register(`scores.${i}.takenOn`)} />
                </Field>
                <Field
                  label="Overall score"
                  required
                  hint={`Between ${min} and ${max}`}
                  error={e?.overall?.message}
                >
                  <Input inputMode="decimal" {...register(`scores.${i}.overall`)} />
                </Field>
                <Field
                  label="Lowest section score"
                  hint="Some programmes set a minimum per section."
                  error={e?.lowestComponent?.message}
                >
                  <Input inputMode="decimal" {...register(`scores.${i}.lowestComponent`)} />
                </Field>
                {fields.length > 1 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-self-start"
                    onClick={() => remove(i)}
                  >
                    <Trash2 aria-hidden="true" />
                    Remove test {i + 1}
                  </Button>
                )}
              </fieldset>
            )
          })}
          {fields.length < Object.keys(LANGUAGE_TEST_LABEL).length && (
            <Button
              size="sm"
              variant="secondary"
              className="self-start"
              onClick={() => {
                const used = scores.map((s) => s.test)
                const next = Object.keys(LANGUAGE_TEST_LABEL).find((t) => !used.includes(t))
                append({ ...EMPTY_SCORE, test: next ?? 'other' })
              }}
            >
              <Plus aria-hidden="true" />
              Add another test
            </Button>
          )}
        </div>
      )}
      <FormActions {...actions} {...status} />
    </form>
  )
}

export function BudgetForm({ initial, onSave, ...actions }: ProfileFormProps<StudentBudget>) {
  const form = useForm<BudgetInput, unknown, StudentBudget>({
    resolver: zodResolver(budgetSchema),
    defaultValues: budgetToForm(initial),
  })
  const { register, formState } = form
  const { errors } = formState
  const status = statusOf(form)
  const { data: currencies = [] } = useCurrencies()
  const ready = currencies.length > 0

  return (
    <form onSubmit={submitWith(form, onSave)} noValidate className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label="Nationality"
          hint="It decides which fees apply to you and which scholarships you can get."
          error={errors.nationality?.message}
        >
          <NativeSelect {...register('nationality')}>
            <option value="">Prefer not to say</option>
            {NATIONALITIES.map((n) => (
              <option key={n.iso2} value={n.iso2}>
                {n.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Do you need a scholarship?">
          <NativeSelect {...register('scholarshipNeed')}>
            <option value="">Not sure yet</option>
            <Options labels={SCHOLARSHIP_NEEDS} />
          </NativeSelect>
        </Field>
        <Field
          label="Currency"
          hint="The one you think in."
          error={errors.currency?.message}
          className="sm:col-span-2 sm:max-w-sm"
        >
          <NativeSelect key={String(ready)} {...register('currency')}>
            <option value="">Choose a currency</option>
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          label="Most you can pay for tuition per year"
          hint="Enter 0 if you need free tuition."
          error={errors.maxTuitionPerYear?.message}
        >
          <Input
            inputMode="decimal"
            placeholder="For example 8,000"
            {...register('maxTuitionPerYear')}
          />
        </Field>
        <Field
          label="Total budget per year"
          hint="Tuition plus rent, food and everything else."
          error={errors.maxTotalPerYear?.message}
        >
          <Input
            inputMode="decimal"
            placeholder="For example 18,000"
            {...register('maxTotalPerYear')}
          />
        </Field>
      </div>
      <FormActions {...actions} {...status} />
    </form>
  )
}
