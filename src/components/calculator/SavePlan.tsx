import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/authentication/auth-context'
import { useSavePlan } from '@/features/finances/queries'
import { calculatorUrl, loginThen, paths } from '@/routes/paths'
import type { Calculator } from './use-calculator'

/** Keep the calculation as a financial plan. */
export function SavePlan({ calc, here }: { calc: Calculator; here: string }) {
  const { status } = useAuth()
  const navigate = useNavigate()
  const savePlan = useSavePlan()
  const { state } = useLocation() as { state: { saved?: boolean } | null }
  const { draft, summary, months } = calc
  const current = JSON.stringify([draft, calc.currency])
  /** The draft as it was last saved, to know whether it changed since. */
  const [saved, setSaved] = useState(state?.saved && draft.planId ? current : null)
  if (!summary?.lines.length || months === null) return null

  if (status !== 'signed_in')
    return (
      <p className="border-t border-line pt-5 text-sm text-ink-secondary">
        <Link to={loginThen(here)} className="font-semibold text-primary hover:underline">
          Log in
        </Link>{' '}
        or{' '}
        <Link to={paths.register} className="font-semibold text-primary hover:underline">
          create a free account
        </Link>{' '}
        to save this as a plan.
      </p>
    )

  const suggestion =
    calc.programme?.title ??
    calc.universityName ??
    (calc.country ? `Studying in ${calc.country.name}` : 'My study plan')
  const name = draft.name.trim() || suggestion
  async function save(id: string | null) {
    const planId = await savePlan
      .mutateAsync({
        id,
        name,
        country: calc.countrySlug || null,
        university: calc.universitySlug || null,
        programme: draft.programme || null,
        feeCategory: calc.category,
        months: months!,
        currency: calc.currency,
        items: calc.items,
      })
      .catch(() => null)
    if (!planId) return
    // The address now belongs to the plan, so reloading opens it again.
    if (planId !== draft.planId) {
      void navigate(calculatorUrl({ plan: planId }), { replace: true, state: { saved: true } })
      return
    }
    // What the records say now is what was saved.
    const records = Object.fromEntries(
      Object.entries(calc.items).filter(([, i]) => i.origin !== 'own'),
    )
    calc.update({ saved: records })
    setSaved(JSON.stringify([{ ...draft, saved: records }, calc.currency]))
  }

  return (
    <form
      className="flex flex-col gap-3 border-t border-line pt-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save(draft.planId)
      }}
    >
      <Field label="Plan name">
        <Input
          maxLength={120}
          placeholder={suggestion}
          value={draft.name}
          onChange={(e) => calc.update({ name: e.target.value })}
        />
      </Field>
      {savePlan.error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {savePlan.error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" loading={savePlan.isPending}>
          {draft.planId ? 'Save changes' : 'Save plan'}
        </Button>
        {draft.planId && (
          <Button
            size="sm"
            variant="ghost"
            disabled={savePlan.isPending}
            onClick={() => void save(null)}
          >
            Save as a new plan
          </Button>
        )}
        <span role="status" className="text-sm font-medium text-success">
          {saved === current && 'Plan saved'}
        </span>
      </div>
      {draft.planId && (
        <Link
          to={paths.dashboardFinancialPlans}
          className="self-start text-sm font-semibold text-primary hover:underline"
        >
          All my plans
        </Link>
      )}
    </form>
  )
}
