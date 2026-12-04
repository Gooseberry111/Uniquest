import { useMemo, useState } from 'react'
import { useAuth } from '@/features/authentication/auth-context'
import { useCountries } from '@/features/discovery/queries'
import { NO_RATES } from '@/features/finances/currency'
import {
  livingItems,
  programmeItems,
  summarise,
  type CostCategory,
} from '@/features/finances/costs'
import {
  changedSinceSaved,
  effectiveItems,
  isMonths,
  writeCostDraft,
  type CostDraft,
  type OwnFigure,
} from '@/features/finances/draft'
import {
  useDisplayCurrency,
  useLivingCosts,
  useProgrammeFacts,
  useRates,
  useUniversityFacts,
} from '@/features/finances/queries'
import { feeCategory } from '@/features/matching/finance'
import { useStudentProfile } from '@/features/student/queries'

/** The draft, the records that fit it, and what it all adds up to. */
export function useCalculator(initial: CostDraft, from: string) {
  const { user } = useAuth()
  const { data: profile } = useStudentProfile()
  const [draft, setDraft] = useState(initial)

  function update(changes: Partial<CostDraft>) {
    setDraft((d) => {
      const next = { ...d, ...changes }
      writeCostDraft(next, from, user?.id ?? null)
      return next
    })
  }

  const { data: countries } = useCountries()
  const programme = useProgrammeFacts(draft.programme ? [draft.programme] : [])
  const p = draft.programme ? programme.data?.[0] : undefined
  const universitySlug = draft.university || p?.university.slug || ''
  const university = useUniversityFacts(universitySlug && !p ? [universitySlug] : [])
  const u = universitySlug && !p ? university.data?.[0] : undefined
  const countrySlug = draft.country || p?.country.slug || u?.country.slug || ''
  const country = countries?.find((c) => c.slug === countrySlug)
  const countryLiving = useLivingCosts(p || u ? undefined : country?.id)

  const category =
    draft.feeCategory ?? feeCategory(profile?.budget.nationality ?? null, country?.iso2 ?? '')
  const living = p?.living ?? u?.living ?? (country ? countryLiving.data : undefined)
  const records = useMemo(
    () => (p ? programmeItems(p, category) : living ? livingItems(living) : {}),
    [p, category, living],
  )

  const months = isMonths(draft.months)
    ? Number(draft.months)
    : draft.months === ''
      ? (p?.durationMonths ?? 12)
      : null
  const [usual, setUsual] = useDisplayCurrency(country?.currencyCode)
  const currency = draft.currency || usual
  const { data: rates = NO_RATES } = useRates()
  const items = effectiveItems(draft, records)

  return {
    draft,
    update,
    /** Type over a figure. Null goes back to the one on record. */
    setFigure(c: CostCategory, figure: OwnFigure | null) {
      const own = { ...draft.own, [c]: figure ?? undefined }
      if (!figure) delete own[c]
      update({ own })
    },
    /** Move the calculation somewhere else. Typed figures stay. */
    setPlace(place: Partial<Pick<CostDraft, 'country' | 'university' | 'programme'>>) {
      update({
        country: countrySlug,
        university: universitySlug,
        ...place,
        saved: {},
        feeCategory: null,
        months: '',
      })
    },
    programme: p,
    country,
    countrySlug,
    universitySlug,
    universityName: p?.university.name ?? u?.name,
    notPublished: Boolean(draft.programme) && programme.isSuccess && !p,
    living: living ?? [],
    records,
    items,
    category,
    months,
    currency,
    setCurrency(code: string) {
      setUsual(code)
      update({ currency: code })
    },
    rates,
    summary: months === null ? null : summarise(items, months, currency, rates),
    changes: changedSinceSaved(draft, records),
  }
}

export type Calculator = ReturnType<typeof useCalculator>
