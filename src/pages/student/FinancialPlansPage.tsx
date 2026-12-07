import { ArrowRight, Plus, Trash2, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { RateNotes } from '@/components/calculator/CostResults'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { NO_RATES, type RateUsed } from '@/features/finances/currency'
import { summarise } from '@/features/finances/costs'
import { useDeletePlan, usePlans, useRates } from '@/features/finances/queries'
import { calculatorUrl, paths } from '@/routes/paths'
import { formatDate, formatDuration, formatMoney } from '@/utils/format'

/** Saved cost calculations, added up again with today's exchange rates. */
export default function FinancialPlansPage() {
  const { data: plans, error, isPending, refetch } = usePlans()
  const { data: rates = NO_RATES } = useRates()
  const remove = useDeletePlan()
  const summaries = (plans ?? []).map((p) => summarise(p.items, p.months, p.currency, rates))
  const used = new Map<string, RateUsed>(
    summaries.flatMap((s) => s.ratesUsed.map((r) => [`${r.from}-${r.to}`, r])),
  )

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <title>Financial plans | Uniquest</title>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Financial plans</h1>
          <p className="mt-2 text-ink-secondary">What each option would cost you.</p>
        </div>
        {Boolean(plans?.length) && (
          <Button asChild>
            <Link to={calculatorUrl({})}>
              <Plus aria-hidden="true" />
              New plan
            </Link>
          </Button>
        )}
      </header>
      {isPending ? (
        <Skeleton className="h-64 rounded-[1.25rem]" />
      ) : error ? (
        <ErrorState
          title="We couldn’t load your plans"
          description={error.message}
          action={<Button onClick={() => void refetch()}>Try again</Button>}
        />
      ) : plans.length === 0 ? (
        <EmptyState
          icon={Wallet}
          titleAs="h2"
          title="No plans yet"
          description="Work out what a programme or country would cost, then save it here."
          className="bg-white"
          action={
            <Button asChild>
              <Link to={paths.costCalculator}>Open the cost calculator</Link>
            </Button>
          }
        />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {plans.map((p, i) => {
              const s = summaries[i]!
              const money = (n: number) => formatMoney(Math.round(n), p.currency)
              return (
                <li
                  key={p.id}
                  className="flex min-w-0 flex-col rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 text-lg leading-snug font-semibold tracking-tight break-words text-ink">
                      <Link to={calculatorUrl({ plan: p.id })} className="hover:text-primary">
                        {p.name}
                      </Link>
                    </h2>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${p.name}`}
                      disabled={remove.isPending}
                      className="-mt-1 -mr-1 hover:text-danger"
                      onClick={() => {
                        if (window.confirm('Delete this plan?')) remove.mutate(p.id)
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {[p.university?.name, p.country?.name, formatDuration(p.months)]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-surface p-4">
                    <div>
                      <dt className="text-xs text-ink-secondary">Per year</dt>
                      <dd className="mt-0.5 font-bold text-ink tabular-nums">{money(s.yearly)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-secondary">Whole programme</dt>
                      <dd className="mt-0.5 font-bold text-ink tabular-nums">{money(s.total)}</dd>
                    </div>
                  </dl>
                  {s.unconverted.length > 0 && (
                    <p className="mt-3 text-xs font-medium text-warning">
                      Some costs are left out, because an exchange rate is missing.
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between gap-3 text-xs text-ink-secondary">
                    Changed {formatDate(p.updatedAt)}
                    <Link
                      to={calculatorUrl({ plan: p.id })}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                    >
                      Open
                      <span className="sr-only"> {p.name}</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
          {remove.error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {remove.error.message}
            </p>
          )}
          <RateNotes rates={[...used.values()]} />
        </>
      )}
    </div>
  )
}
