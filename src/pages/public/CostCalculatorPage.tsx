import { Calculator as CalculatorIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { CostFields } from '@/components/calculator/CostFields'
import { CostResults, TotalBar } from '@/components/calculator/CostResults'
import { PlaceFields } from '@/components/calculator/PlaceFields'
import { SavePlan } from '@/components/calculator/SavePlan'
import { useCalculator } from '@/components/calculator/use-calculator'
import { Breadcrumbs, DetailHeader, ExternalButton } from '@/components/detail/DetailLayout'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/features/authentication/auth-context'
import { COSTS } from '@/features/finances/costs'
import {
  draftFromPlan,
  EMPTY_DRAFT,
  readCostDraft,
  type CostDraft,
} from '@/features/finances/draft'
import { clearCostDraft } from '@/features/finances/draft-key'
import { usePlan } from '@/features/finances/queries'
import { useStudentProfile } from '@/features/student/queries'
import { calculatorUrl, loginThen, paths } from '@/routes/paths'
import { formatExactMoney } from '@/utils/format'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Start from what the link points at, e.g. the programme someone was reading about. */
function draftFromLink(params: URLSearchParams): CostDraft {
  const slug = (key: string) => {
    const v = params.get(key) ?? ''
    return SLUG.test(v) ? v : ''
  }
  return {
    ...EMPTY_DRAFT,
    country: slug('country'),
    university: slug('university'),
    programme: slug('programme'),
  }
}

function Workspace({ initial, from, here }: { initial: CostDraft; from: string; here: string }) {
  const calc = useCalculator(initial, from)
  const { changes, programme } = calc
  return (
    <Container className="grid grid-cols-1 items-start gap-6 pb-16 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {calc.notPublished && (
          <p className="rounded-2xl bg-warning-soft px-5 py-4 text-sm font-medium text-warning">
            This programme isn’t published at the moment. Figures from when you saved are kept.
          </p>
        )}
        {changes.length > 0 && (
          <div className="rounded-2xl bg-info-soft px-5 py-4 text-sm text-info" role="status">
            <p className="font-semibold">The records have changed since you saved this plan.</p>
            <ul className="mt-1.5">
              {changes.map(({ category, before, now }) => (
                <li key={category}>
                  {COSTS[category].label}: was {formatExactMoney(before.amount, before.currency)},
                  now {formatExactMoney(now.amount, now.currency)}. The new figure is used below.
                </li>
              ))}
            </ul>
          </div>
        )}
        <section
          aria-labelledby="cost-place"
          className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8"
        >
          <h2 id="cost-place" className="text-xl font-bold tracking-tight text-ink">
            Where and how long
          </h2>
          <p className="mt-1 mb-6 text-sm text-ink-secondary">
            Choosing a place fills in the costs we have on record. You can change any of them.
          </p>
          <PlaceFields calc={calc} />
          {programme?.officialUrl && (
            <div className="mt-5">
              <ExternalButton href={programme.officialUrl}>Check the official page</ExternalButton>
            </div>
          )}
        </section>
        <CostFields calc={calc} />
        <TotalBar calc={calc} />
      </div>
      <CostResults calc={calc}>
        <SavePlan calc={calc} here={here} />
      </CostResults>
    </Container>
  )
}

function Loader() {
  const { status, user } = useAuth()
  const { search, pathname } = useLocation()
  const [params] = useSearchParams()
  const planId = params.get('plan')
  const plan = usePlan(planId)
  // Defaults such as the currency come from the profile, so wait for it.
  const profile = useStudentProfile()
  const [fresh, setFresh] = useState(0)
  const here = `${pathname}${search}`

  if (planId && status !== 'signed_in' && status !== 'loading')
    return (
      <Container className="pb-16">
        <EmptyState
          icon={CalculatorIcon}
          titleAs="h2"
          title="Log in to open your plan"
          description="Saved plans are private, so only you can open them."
          action={
            <Button asChild>
              <Link to={loginThen(here)}>Log in</Link>
            </Button>
          }
        />
      </Container>
    )
  if (
    status === 'loading' ||
    (status === 'signed_in' && profile.isPending) ||
    (planId && plan.isPending)
  )
    return (
      <Container className="pb-16">
        <Skeleton className="h-96 rounded-[1.5rem]" />
      </Container>
    )
  if (planId && (plan.error || !plan.data))
    return (
      <Container className="pb-16">
        <ErrorState
          title={plan.error ? 'We couldn’t open this plan' : 'This plan no longer exists'}
          description={plan.error?.message ?? 'You may have deleted it.'}
          action={
            plan.error ? (
              <Button onClick={() => void plan.refetch()}>Try again</Button>
            ) : (
              <Button asChild variant="outline">
                <Link to={paths.costCalculator}>Start a new calculation</Link>
              </Button>
            )
          }
        />
      </Container>
    )

  const stored = readCostDraft(search, user?.id ?? null)
  const start = plan.data ? draftFromPlan(plan.data) : draftFromLink(params)
  return (
    <>
      <Workspace
        key={`${search}-${user?.id}-${fresh}`}
        initial={stored ?? start}
        from={search}
        here={here}
      />
      <Container className="-mt-8 pb-16">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            clearCostDraft()
            setFresh((n) => n + 1)
          }}
        >
          {planId ? 'Undo unsaved changes' : 'Start over'}
        </Button>
        {planId && (
          <Button asChild variant="ghost" size="sm">
            <Link to={calculatorUrl({})}>New calculation</Link>
          </Button>
        )}
      </Container>
    </>
  )
}

/** What studying somewhere costs, from records and the student's own figures. */
export default function CostCalculatorPage() {
  return (
    <>
      <title>Study cost calculator | Uniquest</title>
      <DetailHeader>
        <Breadcrumbs items={[{ label: 'Home', to: paths.home }, { label: 'Cost calculator' }]} />
        <h1 className="mt-6 max-w-3xl text-4xl leading-[1.08] font-bold tracking-tight text-ink sm:text-5xl">
          Study cost calculator
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-secondary">
          Add up tuition, living costs and everything else, in the currency you think in.
        </p>
      </DetailHeader>
      <Loader />
    </>
  )
}
