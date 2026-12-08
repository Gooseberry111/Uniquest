import { ExternalLink, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { AdminPageHeader, Panel, RoleOnly } from '@/components/admin/AdminPage'
import { FieldControl } from '@/components/admin/FieldControl'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { FormActions } from '@/components/student/FormActions'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { NativeSelect } from '@/components/ui/native-select'
import {
  toDbValues,
  toFormState,
  validateFormState,
  type FormState,
} from '@/features/admin/form-values'
import {
  useDeleteLivingCost,
  useLivingCosts,
  useSaveLivingCost,
} from '@/features/admin/platform-queries'
import { useOptions } from '@/features/admin/queries'
import type { FieldDef } from '@/features/admin/types'
import { notify } from '@/lib/notice'
import {
  LIVING_COST_CATEGORIES,
  type LivingCost,
  type LivingCostCategory,
  type LivingCostInput,
} from '@/services/platform-admin'
import { formatDate, formatMoney } from '@/utils/format'

const CATEGORY_LABEL: Record<LivingCostCategory, string> = {
  total: 'All living costs together',
  accommodation: 'Accommodation',
  food: 'Food',
  transport: 'Transport',
  health_insurance: 'Health insurance',
  personal: 'Personal spending',
  other: 'Other',
}

const today = () => new Date().toISOString().slice(0, 10)

const FIELDS: FieldDef[] = [
  {
    name: 'category',
    label: 'What it covers',
    type: 'select',
    required: true,
    options: LIVING_COST_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] })),
  },
  {
    name: 'city_id',
    label: 'City',
    type: 'relation',
    source: 'cities',
    dependsOn: 'country_id',
    hint: 'Leave empty when the figure is for the whole country.',
  },
  { name: 'monthly_min', label: 'From, per month', type: 'number', required: true, min: 0 },
  { name: 'monthly_max', label: 'To, per month', type: 'number', required: true, min: 0 },
  {
    name: 'currency_code',
    label: 'Currency',
    type: 'relation',
    source: 'currencies',
    required: true,
  },
  {
    name: 'reference_year',
    label: 'Year of the figures',
    type: 'integer',
    required: true,
    min: 2000,
    max: 2100,
  },
  {
    name: 'last_verified_at',
    label: 'Checked on',
    type: 'date',
    required: true,
    hint: 'The day you read the figures on the official page.',
  },
  { name: 'notes', label: 'Notes', type: 'textarea', maxLength: 500, wide: true },
  {
    name: 'source_id',
    label: 'Official source',
    type: 'source',
    required: true,
    wide: true,
    hint: 'A government, immigration or university page that publishes these figures.',
  },
]

const toRow = (c: LivingCost) => ({
  country_id: c.countryId,
  city_id: c.cityId,
  category: c.category,
  monthly_min: c.monthlyMin,
  monthly_max: c.monthlyMax,
  currency_code: c.currency,
  reference_year: c.year,
  notes: c.notes,
  last_verified_at: c.checkedOn,
  source_id: c.sourceId,
})

function CostForm({
  countryId,
  editing,
  currency,
  onDone,
}: {
  countryId: string
  editing: LivingCost | null
  currency: string
  onDone: () => void
}) {
  const save = useSaveLivingCost()
  const [values, setValues] = useState<FormState>(() => ({
    ...toFormState(
      FIELDS,
      editing
        ? toRow(editing)
        : {
            currency_code: currency,
            reference_year: new Date().getFullYear(),
            last_verified_at: today(),
          },
    ),
    country_id: countryId,
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(e: FormEvent) {
    e.preventDefault()
    const payload = toDbValues(FIELDS, values)
    const found = validateFormState(FIELDS, values)
    if (
      !found.monthly_max &&
      typeof payload.monthly_min === 'number' &&
      typeof payload.monthly_max === 'number' &&
      payload.monthly_max < payload.monthly_min
    )
      found.monthly_max = 'Must be at least the “from” amount'
    setErrors(found)
    if (Object.values(found).some(Boolean)) return
    save.mutate(
      { id: editing?.id ?? null, values: { ...payload, country_id: countryId } as LivingCostInput },
      {
        onSuccess: () => {
          notify({ text: editing ? 'Figure updated.' : 'Figure added.', tone: 'success' })
          onDone()
        },
      },
    )
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <FieldControl
            key={field.name}
            field={field}
            value={values[field.name]}
            values={values}
            error={errors[field.name]}
            onChange={(value) => {
              setValues((v) => ({ ...v, [field.name]: value }))
              setErrors((e) => ({ ...e, [field.name]: '' }))
            }}
          />
        ))}
      </div>
      <FormActions
        submitLabel={editing ? 'Save figure' : 'Add figure'}
        saving={save.isPending}
        saved={false}
        error={
          Object.values(errors).some(Boolean)
            ? 'Please fix the highlighted fields.'
            : save.error?.message.replace(
                'A record with these details already exists.',
                'There is already a figure for this place, category and year. Edit that one instead.',
              )
        }
        actions={
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        }
      />
    </form>
  )
}

function CostRow({ cost: c, onEdit }: { cost: LivingCost; onEdit: () => void }) {
  const remove = useDeleteLivingCost()
  const what = `${CATEGORY_LABEL[c.category]}, ${c.cityName ?? 'whole country'}, ${c.year}`
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">
          {CATEGORY_LABEL[c.category]}
          <span className="ml-2 text-sm font-normal text-ink-secondary">
            {c.cityName ?? 'Whole country'}
          </span>
        </p>
        <p className="mt-0.5 text-sm text-ink">
          {c.monthlyMin === c.monthlyMax
            ? formatMoney(c.monthlyMin, c.currency)
            : `${formatMoney(c.monthlyMin, c.currency)} to ${formatMoney(c.monthlyMax, c.currency)}`}{' '}
          a month
        </p>
        <p className="mt-0.5 text-xs text-ink-secondary">
          {c.year} figures, checked {formatDate(c.checkedOn)}
          {c.sourceUrl && (
            <>
              {' · '}
              <a
                href={c.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                {c.sourceName ?? 'Source'}
                <ExternalLink className="size-3" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </>
          )}
        </p>
        {c.notes && <p className="mt-1 text-xs break-words text-ink-secondary">{c.notes}</p>}
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" aria-label={`Edit ${what}`} onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Delete ${what}`}
          className="text-danger hover:bg-danger-soft hover:text-danger"
          loading={remove.isPending}
          onClick={() => {
            if (window.confirm(`Delete ${what}? Budgets stop counting it at once.`))
              remove.mutate(c.id, {
                onSuccess: () => notify({ text: 'Figure deleted.', tone: 'success' }),
                onError: (e) => notify({ text: e.message, tone: 'error' }),
              })
          }}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </div>
    </li>
  )
}

function Costs({ countryId, countryName }: { countryId: string; countryName: string }) {
  const { data, isPending, error, refetch } = useLivingCosts(countryId)
  // null: no form; 'new': adding; otherwise the figure being edited.
  const [editing, setEditing] = useState<LivingCost | 'new' | null>(null)
  const currency = data?.[0]?.currency ?? ''

  if (isPending) return <Skeleton className="h-64 rounded-[1.25rem]" />
  if (error) return <DataErrorState error={error} onRetry={() => void refetch()} />
  return (
    <Panel
      id="costs"
      title={`Living costs in ${countryName}`}
      description="Monthly figures for one student, from official pages. Students see them in budgets, the calculator and matching."
      icon={Wallet}
      actions={
        editing === null && (
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus aria-hidden="true" />
            Add a figure
          </Button>
        )
      }
    >
      {editing !== null && (
        <div className="mb-5 rounded-2xl border border-primary/20 bg-lavender-soft/40 p-4 sm:p-5">
          <h3 className="mb-4 text-sm font-bold text-ink">
            {editing === 'new' ? 'New figure' : 'Edit figure'}
          </h3>
          <CostForm
            key={editing === 'new' ? 'new' : editing.id}
            countryId={countryId}
            editing={editing === 'new' ? null : editing}
            currency={currency}
            onDone={() => setEditing(null)}
          />
        </div>
      )}
      {data.length ? (
        <ul className="divide-y divide-line">
          {data.map((c) => (
            <CostRow key={c.id} cost={c} onEdit={() => setEditing(c)} />
          ))}
        </ul>
      ) : (
        editing === null && (
          <EmptyState
            icon={Wallet}
            titleAs="h3"
            title="No figures yet"
            description="Add the official monthly figure, for example the amount a student visa asks students to show."
          />
        )
      )}
    </Panel>
  )
}

export default function LivingCostsPage() {
  const [params, setParams] = useSearchParams()
  const { data: countries = [], isPending } = useOptions('countries')
  const countryId = params.get('country') ?? ''
  const country = countries.find((c) => c.value === countryId)
  const regions = useMemo(
    () => [...new Set(countries.map((c) => c.group ?? ''))].sort(),
    [countries],
  )

  return (
    <RoleOnly role="admin" title="Living costs">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <title>Living costs | Uniquest admin</title>
        <AdminPageHeader
          eyebrow="Catalogue"
          title="Living costs"
          description="One figure per place, category and year. Changes reach students at once."
        />
        <div className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
          <NativeSelect
            aria-label="Country"
            value={countryId}
            disabled={isPending}
            onChange={(e) => setParams(e.target.value ? { country: e.target.value } : {})}
          >
            <option value="">Choose a country</option>
            {regions.map((region) => (
              <optgroup key={region} label={region}>
                {countries
                  .filter((c) => (c.group ?? '') === region)
                  .map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </NativeSelect>
        </div>
        {country ? (
          <Costs key={country.value} countryId={country.value} countryName={country.label} />
        ) : (
          !isPending && (
            <EmptyState
              icon={Wallet}
              titleAs="h2"
              title="Choose a country"
              description="The data quality report lists the countries that have no figures yet."
              className="bg-white"
            />
          )
        )}
      </div>
    </RoleOnly>
  )
}
