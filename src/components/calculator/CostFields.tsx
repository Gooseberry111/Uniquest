import { RotateCcw } from 'lucide-react'
import { useId } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useCurrencies } from '@/features/discovery/queries'
import {
  COST_CATEGORIES,
  COSTS,
  PERIOD_LABEL,
  type CostCategory,
  type CostGroup,
  type CostPeriod,
} from '@/features/finances/costs'
import { isAmount } from '@/features/finances/draft'
import { describeFreshness, formatMoney } from '@/utils/format'
import type { Calculator } from './use-calculator'

const GROUPS: readonly { group: CostGroup; title: string; text: string }[] = [
  {
    group: 'tuition',
    title: 'Tuition',
    text: 'What the university charges for teaching.',
  },
  {
    group: 'living',
    title: 'Living costs',
    text: 'Estimates. What you spend depends on where and how you live.',
  },
  { group: 'other', title: 'Other yearly costs', text: 'Costs that come back every year.' },
  { group: 'once', title: 'One-off costs', text: 'Paid once, usually before you start.' },
]

/** Where the figure in use comes from, in a few words. */
function Origin({ calc, category }: { calc: Calculator; category: CostCategory }) {
  const item = calc.items[category]
  if (!item) return null
  if (item.origin === 'own') return <Badge variant="neutral">Your figure</Badge>
  if (!calc.records[category]) return <Badge variant="warning">From when you saved</Badge>
  if (item.origin === 'estimate') return <Badge variant="info">Estimate</Badge>
  const fee = calc.programme?.tuition.find((t) => t.amount === item.amount)
  const checked = fee ?? calc.programme
  const fresh = checked
    ? describeFreshness(checked.verification.status, checked.verification.lastVerifiedAt)
    : null
  return (
    <Badge variant={fresh?.kind === 'verified' ? 'success' : 'warning'}>
      {fresh?.label ?? 'On record'}
    </Badge>
  )
}

function Figure({ calc, category }: { calc: Calculator; category: CostCategory }) {
  const { label, periods, hint } = COSTS[category]
  const { data: currencies = [] } = useCurrencies()
  const id = useId()
  const own = calc.draft.own[category]
  const record = calc.records[category] ?? calc.draft.saved[category]
  const currency = own?.currency ?? record?.currency ?? calc.country?.currencyCode ?? calc.currency
  const period = own?.period ?? record?.period ?? periods[0]!
  const amount = own?.amount ?? (record ? String(record.amount) : '')
  const invalid = Boolean(own?.amount.trim()) && !isAmount(own!.amount)
  const set = (changes: Partial<{ amount: string; currency: string; period: CostPeriod }>) =>
    calc.setFigure(category, { amount, currency, period, ...changes })

  const range = calc.living.find((l) => l.category === (category === 'living' ? 'total' : category))
  const replaced = category === 'living' && !calc.items.living && record
  const note = replaced
    ? 'Not counted, because you entered separate costs below.'
    : range
      ? `On record: ${formatMoney(range.min, range.currency)}${range.max > range.min ? ` to ${formatMoney(range.max, range.currency)}` : ''} a month (${range.city ? 'this city' : 'whole country'}, ${range.year}).${range.notes ? ` ${range.notes}.` : ''}`
      : hint

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <Origin calc={calc} category={category} />
        {own && record && (
          <button
            type="button"
            onClick={() => calc.setFigure(category, null)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Use the figure on record
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          id={id}
          inputMode="decimal"
          placeholder="0"
          value={amount}
          aria-invalid={invalid || undefined}
          aria-describedby={note || invalid ? `${id}-note` : undefined}
          onChange={(e) => set({ amount: e.target.value })}
          className="min-w-0 flex-1"
        />
        <NativeSelect
          aria-label={`${label}: currency`}
          value={currency}
          onChange={(e) => set({ currency: e.target.value })}
          wrapperClassName="w-20 shrink-0 sm:w-24"
          className="max-sm:pr-7 max-sm:pl-3 max-sm:text-sm"
        >
          {!currencies.some((c) => c.code === currency) && <option>{currency}</option>}
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
        </NativeSelect>
        {periods.length > 1 && (
          <NativeSelect
            aria-label={`${label}: how often`}
            value={period}
            onChange={(e) => set({ period: e.target.value as CostPeriod })}
            wrapperClassName="w-32 shrink-0 sm:w-36"
            className="max-sm:pr-7 max-sm:pl-3 max-sm:text-sm"
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      {(invalid || note) && (
        <p
          id={`${id}-note`}
          role={invalid ? 'alert' : undefined}
          className={
            invalid
              ? 'mt-1.5 text-[0.8125rem] font-medium text-danger'
              : 'mt-1.5 text-[0.8125rem] text-ink-secondary'
          }
        >
          {invalid ? 'Enter an amount, for example 1,250' : note}
        </p>
      )}
    </div>
  )
}

/** Every cost, filled in from records where there are any and free to change. */
export function CostFields({ calc }: { calc: Calculator }) {
  const perCredit = calc.programme?.tuition.some(
    (t) => t.category === calc.category && t.period === 'per_credit',
  )
  return (
    <>
      {GROUPS.map(({ group, title, text }) => (
        <section
          key={group}
          aria-labelledby={`costs-${group}`}
          className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8"
        >
          <h2 id={`costs-${group}`} className="text-xl font-bold tracking-tight text-ink">
            {title}
          </h2>
          <p className="mt-1 mb-6 text-sm text-ink-secondary">
            {group === 'tuition' && perCredit
              ? 'This programme charges per credit. Work out the yearly amount on its official page and enter it here.'
              : text}
          </p>
          <div className="divide-y divide-line">
            {COST_CATEGORIES.filter(
              (c) =>
                COSTS[c].group === group &&
                // Only where a source publishes one figure for everything.
                (c !== 'living' ||
                  calc.records.living ||
                  calc.draft.saved.living ||
                  calc.draft.own.living),
            ).map((c) => (
              <Figure key={c} calc={calc} category={c} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
