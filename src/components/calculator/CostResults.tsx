import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/native-select'
import { useCurrencies } from '@/features/discovery/queries'
import { convert, formatRate, isStale, type RateUsed } from '@/features/finances/currency'
import { COSTS, PERIOD_LABEL, type CostSummary } from '@/features/finances/costs'
import { useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'
import { useStudentProfile } from '@/features/student/queries'
import { formatDate, formatDuration, formatExactMoney, formatMoney } from '@/utils/format'
import type { Calculator } from './use-calculator'

const Row = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-2.5">
    <dt className="text-sm text-ink">
      {label}
      {note && <span className="block text-xs text-ink-secondary">{note}</span>}
    </dt>
    <dd className="shrink-0 text-sm font-semibold text-ink tabular-nums">{children}</dd>
  </div>
)

/** Which exchange rates were used, how old they are and who published them. */
export function RateNotes({ rates }: { rates: readonly RateUsed[] }) {
  if (!rates.length) return null
  return (
    <div className="text-xs leading-relaxed text-ink-secondary">
      <ul className="flex flex-col gap-1.5">
        {rates.map((r) => (
          <li key={r.from}>
            <span className="font-semibold text-ink">
              1 {r.from} = {formatRate(r.rate)} {r.to}
            </span>
            {r.date && `, ${formatDate(r.date)}`}
            {r.sources.length > 0 && `. ${r.sources.join('; ')}`}.
          </li>
        ))}
      </ul>
      <p className="mt-2">
        Conversions are indicative. Banks and card companies use their own rates and add fees.
        {rates.some((r) => isStale(r.date)) &&
          ' Some of these rates are more than two weeks old, so check a current one.'}
      </p>
    </div>
  )
}

/** How a yearly total compares with the budget in the student's profile. */
function Budget({ summary, rates }: { summary: CostSummary; rates: Calculator['rates'] }) {
  const { data: profile } = useStudentProfile()
  const { currency, maxTotalPerYear } = profile?.budget ?? {}
  if (!currency || maxTotalPerYear == null || !summary.yearly) return null
  const budget = convert(maxTotalPerYear, currency, summary.currency, rates)
  if (budget === null) return null
  const left = budget - summary.yearly
  return (
    <p
      className={
        left >= 0
          ? 'rounded-xl bg-success-soft px-4 py-3 text-sm font-medium text-success'
          : 'rounded-xl bg-warning-soft px-4 py-3 text-sm font-medium text-warning'
      }
    >
      {formatMoney(Math.round(Math.abs(left)), summary.currency)} a year{' '}
      {left >= 0 ? 'under' : 'over'} the budget in your profile.
    </p>
  )
}

/** Original and converted amount of every cost. */
function Breakdown({ summary }: { summary: CostSummary }) {
  const money = (n: number | null) =>
    n === null ? 'No rate' : formatMoney(Math.round(n), summary.currency)
  return (
    <details className="group border-t border-line pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
        Every amount, original and converted
        <ChevronDown
          className="size-4 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="mt-3 divide-y divide-line">
        {summary.lines.map((l) => (
          <li key={l.category} className="py-2.5 text-sm">
            <p className="flex justify-between gap-3">
              <span className="text-ink">{COSTS[l.category].label}</span>
              <span className="font-semibold text-ink tabular-nums">{money(l.total)}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {formatExactMoney(l.item.amount, l.item.currency)} {PERIOD_LABEL[l.item.period]}
              {l.item.period !== 'once' &&
                l.item.period !== 'programme' &&
                `, counted over ${formatDuration(summary.months) ?? ''}`}
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Running total that stays in view on small screens until the results do. */
export function TotalBar({ calc }: { calc: Calculator }) {
  const { status } = useAuth()
  const { summary } = calc
  if (!summary?.lines.length) return null
  return (
    <a
      href="#results"
      className={cn(
        'sticky z-30 flex items-center justify-between gap-3 rounded-2xl bg-primary-deep px-5 py-3.5 text-white shadow-lift lg:hidden',
        // Above the tab bar that signed-in students have on small screens.
        status === 'signed_in' ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-4',
      )}
    >
      <span className="font-bold tabular-nums">
        {formatMoney(Math.round(summary.yearly), summary.currency)}{' '}
        <span className="text-sm font-normal text-white/75">a year</span>
      </span>
      <span className="text-sm font-semibold">See the details</span>
    </a>
  )
}

export function CostResults({ calc, children }: { calc: Calculator; children?: ReactNode }) {
  const { data: currencies = [] } = useCurrencies()
  const { summary: s, currency } = calc
  const money = (n: number) => formatMoney(Math.round(n), currency)
  const empty = !s || !s.lines.length
  const duration = formatDuration(calc.months)
  return (
    <section
      id="results"
      aria-labelledby="cost-total"
      className="flex min-w-0 scroll-mt-28 flex-col gap-5 rounded-[1.5rem] border border-line bg-white p-5 shadow-lift sm:p-7 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
    >
      <Field label="Show amounts in">
        <NativeSelect value={currency} onChange={(e) => calc.setCurrency(e.target.value)}>
          {!currencies.some((c) => c.code === currency) && <option>{currency}</option>}
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.name}
            </option>
          ))}
        </NativeSelect>
      </Field>

      <div aria-live="polite">
        <h2 id="cost-total" className="text-sm font-medium text-ink-secondary">
          Estimated total per year
        </h2>
        <p className="mt-1 text-4xl font-bold tracking-tight text-ink tabular-nums">
          {empty ? 'No costs yet' : money(s.yearly)}
        </p>
        {empty && (
          <p className="mt-2 text-sm text-ink-secondary">
            {s
              ? 'Choose a country or enter what you know.'
              : 'Enter how long you’ll study, between 1 and 120 months.'}
          </p>
        )}
      </div>

      {!empty && (
        <>
          <dl className="divide-y divide-line border-t border-line">
            <Row label="Tuition per year">{money(s.tuition)}</Row>
            <Row label="Living costs per year" note="Estimate">
              {money(s.living)}
            </Row>
            <Row label="Other costs per year">{money(s.other)}</Row>
            <Row label="One-off costs">{money(s.once)}</Row>
            <Row label="Whole programme" note={duration ?? undefined}>
              <span className="text-base font-bold">{money(s.total)}</span>
            </Row>
            <Row label="Monthly budget" note="Everything, spread over each month of study">
              {money(s.monthly)}
            </Row>
          </dl>
          {s.unconverted.length > 0 && (
            <p
              role="alert"
              className="rounded-xl bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
            >
              Not included, because we have no exchange rate:{' '}
              {s.unconverted.map((c) => COSTS[c].label.toLowerCase()).join(', ')}.
            </p>
          )}
          <Budget summary={s} rates={calc.rates} />
          {children}
          <Breakdown summary={s} />
          <RateNotes rates={s.ratesUsed} />
        </>
      )}
    </section>
  )
}
