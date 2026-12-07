import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { AddToComparison } from '@/components/comparison/AddToComparison'
import { ProgrammeComparison } from '@/components/comparison/ProgrammeComparison'
import { UniversityComparison } from '@/components/comparison/UniversityComparison'
import { Breadcrumbs, DetailHeader } from '@/components/detail/DetailLayout'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/feedback'
import { NativeSelect } from '@/components/ui/native-select'
import { useAuth } from '@/features/authentication/auth-context'
import {
  MAX_COMPARED,
  readSlugs,
  selection,
  type ComparisonKind,
  type Pick,
} from '@/features/comparison/selection'
import { useCurrencies } from '@/features/discovery/queries'
import {
  useComparisons,
  useDeleteComparison,
  useDisplayCurrency,
  useProgrammeFacts,
  useRates,
  useSaveComparison,
  useUniversityFacts,
} from '@/features/finances/queries'
import { useAnswers } from '@/features/matching/use-answers'
import { cn } from '@/lib/utils'
import { compareUrl, loginThen, paths } from '@/routes/paths'
import { formatDate } from '@/utils/format'

const KINDS: readonly { kind: ComparisonKind; label: string }[] = [
  { kind: 'programmes', label: 'Programmes' },
  { kind: 'universities', label: 'Universities' },
]

function SaveComparison({ kind, items }: { kind: ComparisonKind; items: readonly Pick[] }) {
  const { status } = useAuth()
  const { pathname, search } = useLocation()
  const save = useSaveComparison()
  const slugs = items.map((i) => i.slug)
  if (items.length < 2) return null
  if (status !== 'signed_in')
    return (
      <p className="text-sm text-ink-secondary">
        <Link
          to={loginThen(`${pathname}${search}`)}
          className="font-semibold text-primary hover:underline"
        >
          Log in
        </Link>{' '}
        to save this comparison. The link in your address bar also opens it again.
      </p>
    )
  const saved = save.isSuccess && save.variables?.slugs.join() === slugs.join()
  return (
    <div className="flex flex-wrap items-center gap-3">
      {saved ? (
        <p role="status" className="text-sm font-medium text-success">
          Comparison saved
        </p>
      ) : (
        <Button
          size="sm"
          loading={save.isPending}
          onClick={() =>
            save.mutate({ kind, title: items.map((i) => i.name).join(' and '), slugs })
          }
        >
          Save this comparison
        </Button>
      )}
      {save.error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {save.error.message}
        </p>
      )}
    </div>
  )
}

function SavedComparisons() {
  const { data } = useComparisons()
  const remove = useDeleteComparison()
  if (!data?.length) return null
  return (
    <section aria-labelledby="saved-comparisons">
      <h2 id="saved-comparisons" className="text-lg font-bold tracking-tight text-ink">
        Saved comparisons
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.map((c) => (
          <li
            key={c.id}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white py-3 pr-3 pl-4 shadow-soft"
          >
            <Link
              to={compareUrl(
                c.kind,
                c.items.map((i) => i.slug),
              )}
              className="min-w-0 flex-1 text-ink hover:text-primary"
            >
              <span className="block truncate text-sm font-semibold">{c.title}</span>
              <span className="text-xs text-ink-secondary">
                {c.kind === 'programmes' ? 'Programmes' : 'Universities'}, saved{' '}
                {formatDate(c.createdAt)}
                {c.items.length < 2 && '. Some are no longer published.'}
              </span>
            </Link>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Delete ${c.title}`}
              disabled={remove.isPending}
              className="hover:text-danger"
              onClick={() => {
                if (window.confirm('Delete this saved comparison?')) remove.mutate(c.id)
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Comparison({ kind, slugs }: { kind: ComparisonKind; slugs: readonly string[] }) {
  const [, setParams] = useSearchParams()
  const { answers } = useAnswers()
  // Eligibility and match need at least some idea of the student.
  const known = answers.goals.degreeLevelId || answers.academic ? answers : null
  const programmes = useProgrammeFacts(
    kind === 'programmes' ? slugs : [],
    answers.budget.nationality,
  )
  const universities = useUniversityFacts(kind === 'universities' ? slugs : [])
  const { data: rates } = useRates()
  const { data: currencies = [] } = useCurrencies()
  const [currency, setCurrency] = useDisplayCurrency()
  const query = kind === 'programmes' ? programmes : universities

  const found: Pick[] =
    kind === 'programmes'
      ? (programmes.data ?? []).map((p) => ({ slug: p.slug, name: p.title }))
      : (universities.data ?? []).map((u) => ({ slug: u.slug, name: u.name }))

  /** The address holds the comparison; the picks on other pages follow it. */
  function change(items: readonly Pick[]) {
    selection.set(kind, items)
    const key = kind === 'programmes' ? 'programme' : 'university'
    setParams(items.length ? items.map((i): [string, string] => [key, i.slug]) : { kind }, {
      preventScrollReset: true,
    })
  }
  const remove = (slug: string) => change(found.filter((i) => i.slug !== slug))
  const gone = query.isSuccess ? slugs.length - found.length : 0

  return (
    <div className="flex flex-col gap-6">
      {slugs.length > 0 && query.isPending && <Skeleton className="h-96 rounded-[1.5rem]" />}
      {slugs.length > 0 && query.error && (
        <DataErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {gone > 0 && (
        <p className="rounded-2xl bg-warning-soft px-5 py-4 text-sm font-medium text-warning">
          {gone === 1 ? 'One choice isn’t' : `${gone} choices aren’t`} published at the moment, so{' '}
          {gone === 1 ? 'it is' : 'they are'} left out.
        </p>
      )}
      {found.length > 0 && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SaveComparison kind={kind} items={found} />
            <Field label="Show amounts in" className="ml-auto w-full sm:w-64">
              <NativeSelect value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {!currencies.some((c) => c.code === currency) && <option>{currency}</option>}
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          {kind === 'programmes' ? (
            <ProgrammeComparison
              items={programmes.data ?? []}
              currency={currency}
              rates={rates}
              answers={known}
              onRemove={remove}
            />
          ) : (
            <UniversityComparison
              items={universities.data ?? []}
              currency={currency}
              rates={rates}
              onRemove={remove}
            />
          )}
        </>
      )}
      {(slugs.length === 0 || query.isSuccess) &&
        (found.length < MAX_COMPARED ? (
          <AddToComparison
            kind={kind}
            picked={found.map((i) => i.slug)}
            onAdd={(item) => change([...found, item])}
          />
        ) : (
          <p className="text-sm text-ink-secondary">
            That’s {MAX_COMPARED}, the most you can compare at once. Remove one to add another.
          </p>
        ))}
    </div>
  )
}

/** Programmes or universities side by side. The address is the comparison, so it can be shared. */
export default function ComparePage() {
  const [params] = useSearchParams()
  const [initial] = useState(selection.get)
  const programmes = readSlugs(params.getAll('programme'))
  const universities = readSlugs(params.getAll('university'))
  const kind: ComparisonKind =
    universities.length && !programmes.length
      ? 'universities'
      : params.get('kind') === 'universities' && !programmes.length
        ? 'universities'
        : 'programmes'

  // Opened from the menu: continue with what was picked on other pages.
  if (![...params.keys()].length && initial[initial.latest].length)
    return (
      <Navigate
        replace
        to={compareUrl(
          initial.latest,
          initial[initial.latest].map((i) => i.slug),
        )}
      />
    )

  const picks = selection.get()
  return (
    <>
      <title>Compare | Uniquest</title>
      <DetailHeader>
        <Breadcrumbs items={[{ label: 'Home', to: paths.home }, { label: 'Compare' }]} />
        <h1 className="mt-6 text-4xl leading-[1.08] font-bold tracking-tight text-ink sm:text-5xl">
          Compare your options
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-secondary">
          Put up to {MAX_COMPARED} side by side: costs, requirements, deadlines and funding.
        </p>
        <nav aria-label="What to compare" className="mt-7">
          <ul className="inline-flex rounded-2xl border border-line bg-white p-1 shadow-soft">
            {KINDS.map((k) => (
              <li key={k.kind}>
                <Link
                  to={
                    k.kind === 'programmes' && !picks.programmes.length
                      ? `${paths.compare}?kind=programmes`
                      : compareUrl(
                          k.kind,
                          picks[k.kind].map((i) => i.slug),
                        )
                  }
                  aria-current={k.kind === kind ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold transition-colors sm:px-6',
                    k.kind === kind
                      ? 'bg-primary text-white'
                      : 'text-ink-secondary hover:text-primary',
                  )}
                >
                  {k.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </DetailHeader>
      <Container className="flex flex-col gap-10 pb-16">
        <Comparison
          key={kind}
          kind={kind}
          slugs={kind === 'programmes' ? programmes : universities}
        />
        <SavedComparisons />
      </Container>
    </>
  )
}
