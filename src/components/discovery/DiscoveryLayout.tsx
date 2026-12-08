import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { clearFilters, countActiveFilters, withParams } from '@/features/discovery/filters'
import { activeFilterChips, type FilterDef } from '@/features/discovery/filter-defs'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/utils/format'
import { FilterPanel } from './FilterPanel'

export interface SortOption {
  value: string
  label: string
}

export interface DiscoveryLayoutProps {
  eyebrow: string
  title: string
  description: string
  searchPlaceholder: string
  searchLabel: string
  defs: readonly FilterDef[]
  sortOptions: readonly SortOption[]
  defaultSort: string
  /** Total results, or undefined while the first load is pending. */
  total: number | undefined
  noun: { singular: string; plural: string }
  page: number
  pageCount: number
  /** True while a new page of results is loading over the old one. */
  refreshing?: boolean
  /** True when results could not be loaded. */
  failed?: boolean
  aside?: ReactNode
  children: ReactNode
}

function SearchBox({ placeholder, label }: { placeholder: string; label: string }) {
  const [params] = useSearchParams()
  const current = params.get('q') ?? ''
  // Re-mount when the URL query changes (back button, "clear"), resetting the input.
  return <SearchForm key={current} initial={current} placeholder={placeholder} label={label} />
}

function SearchForm({
  initial,
  placeholder,
  label,
}: {
  initial: string
  placeholder: string
  label: string
}) {
  const [params, setParams] = useSearchParams()
  const [value, setValue] = useState(initial)
  const id = useId()

  function submit(event: FormEvent) {
    event.preventDefault()
    setParams(withParams(params, { q: value.trim() }))
  }

  return (
    <form role="search" onSubmit={submit} className="relative flex w-full max-w-2xl items-center">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-4 z-10 size-5 text-ink-secondary"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        maxLength={120}
        enterKeyHint="search"
        className="h-14 w-full rounded-2xl border border-white bg-white/95 pr-28 pl-12 text-[0.9375rem] text-ink shadow-lift backdrop-blur placeholder:text-ink-muted focus:border-primary/40 focus:ring-4 focus:ring-primary/10 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <Button type="submit" className="absolute right-2 h-10">
        Search
      </Button>
    </form>
  )
}

/**
 * Shared shell for the universities, programmes and scholarships pages.
 * Filters live in the URL. On desktop they apply instantly; on mobile they
 * are edited in a bottom sheet and applied with one tap.
 */
export function DiscoveryLayout(props: DiscoveryLayoutProps) {
  const {
    defs,
    sortOptions,
    defaultSort,
    total,
    noun,
    page,
    pageCount,
    refreshing,
    failed,
    children,
  } = props
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(params)
  const [sheetOpen, setSheetOpen] = useState(false)
  const resultsRef = useRef<HTMLDivElement>(null)
  const activeCount = countActiveFilters(params)
  const chips = activeFilterChips(defs, params)
  const sortId = useId()

  const apply = (next: URLSearchParams) => setParams(next, { preventScrollReset: true })

  function goToPage(next: number) {
    setParams(withParams(params, { page: next }))
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const draftCount = countActiveFilters(draft)

  return (
    <>
      <section className="relative isolate -mt-(--header-space) overflow-hidden bg-hero-gradient pt-(--header-space)">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-dot-grid [mask-image:linear-gradient(to_bottom,#000,transparent)] opacity-40"
        />
        <div
          aria-hidden="true"
          className="absolute -top-20 right-[-10%] -z-10 size-[32rem] rounded-full bg-primary-bright/15 blur-3xl"
        />
        <Container className="pt-8 pb-10 sm:pt-12 sm:pb-14">
          <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
            {props.eyebrow}
          </p>
          <h1 className="mt-2 text-[2.25rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-ink sm:text-5xl">
            {props.title}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink/75 sm:text-lg">
            {props.description}
          </p>
          <div className="mt-7">
            <SearchBox placeholder={props.searchPlaceholder} label={props.searchLabel} />
          </div>
        </Container>
      </section>

      <Container className="grid grid-cols-1 gap-8 pt-6 pb-16 sm:pb-24 lg:grid-cols-[17.5rem_1fr] lg:gap-10">
        {/* Desktop filters */}
        <aside aria-label="Filters" className="hidden lg:block">
          <div className="sticky top-28 max-h-[calc(100dvh-8rem)] [scrollbar-width:thin] overflow-y-auto overscroll-contain rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Filters</h2>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => apply(clearFilters(params))}
                  className="rounded-lg text-sm font-semibold text-primary hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <FilterPanel defs={defs} value={params} onChange={apply} />
          </div>
          {props.aside}
        </aside>

        <div ref={resultsRef} className="min-w-0 scroll-mt-28">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-secondary" aria-live="polite">
              {failed ? (
                'Results unavailable'
              ) : total === undefined ? (
                'Loading results…'
              ) : (
                <>
                  <span className="font-semibold text-ink">{formatNumber(total)}</span>{' '}
                  {total === 1 ? noun.singular : noun.plural}
                  {params.get('q') && (
                    <>
                      {' '}
                      for “<span className="font-semibold text-ink">{params.get('q')}</span>”
                    </>
                  )}
                </>
              )}
            </p>
            <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
              <Sheet
                open={sheetOpen}
                onOpenChange={(open) => {
                  if (open) setDraft(new URLSearchParams(params))
                  setSheetOpen(open)
                }}
              >
                <SheetTrigger asChild>
                  <Button variant="outline" className="lg:hidden">
                    <SlidersHorizontal aria-hidden="true" />
                    Filters
                    {activeCount > 0 && (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[0.6875rem] font-bold text-white">
                        {activeCount}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" title="Filters" className="lg:hidden">
                  <FilterPanel defs={defs} value={draft} onChange={setDraft} className="pt-2" />
                  <div className="sticky bottom-0 -mx-5 mt-2 flex gap-3 border-t border-line bg-white px-5 pt-4">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setDraft(clearFilters(draft))}
                      disabled={draftCount === 0}
                    >
                      Clear all
                    </Button>
                    <SheetClose asChild>
                      <Button className="flex-[2]" onClick={() => apply(draft)}>
                        Apply filters
                      </Button>
                    </SheetClose>
                  </div>
                </SheetContent>
              </Sheet>

              <div className="relative flex min-w-0 flex-1 items-center sm:flex-none">
                <label htmlFor={sortId} className="sr-only">
                  Sort by
                </label>
                <ArrowUpDown
                  className="pointer-events-none absolute left-3 size-4 text-ink-secondary"
                  aria-hidden="true"
                />
                <select
                  id={sortId}
                  value={params.get('sort') ?? defaultSort}
                  onChange={(e) =>
                    apply(
                      withParams(params, {
                        sort: e.target.value === defaultSort ? null : e.target.value,
                      }),
                    )
                  }
                  className="h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl border border-line bg-white pr-4 pl-9 text-sm font-medium text-ink hover:border-primary/30 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/12 focus-visible:outline-none"
                >
                  {sortOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Active filters */}
          {chips.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map((chip) => (
                <li key={`${chip.key}-${chip.value}`}>
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = params
                        .getAll(chip.key)
                        .flatMap((v) => v.split(','))
                        .filter((v) => v !== chip.value)
                      apply(withParams(params, { [chip.key]: remaining }))
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-lavender pr-2 pl-3 text-[0.8125rem] font-medium text-primary transition-colors hover:bg-[#ddd2ff]"
                    aria-label={`Remove filter ${chip.label}`}
                  >
                    {chip.label}
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => apply(clearFilters(params))}
                  className="h-8 rounded-full px-2 text-[0.8125rem] font-semibold text-ink-secondary hover:text-primary"
                >
                  Clear all
                </button>
              </li>
            </ul>
          )}

          <div
            className={cn(
              'mt-6 transition-opacity duration-200',
              refreshing && 'pointer-events-none opacity-60',
            )}
            aria-busy={refreshing || undefined}
          >
            {/* The filters' heading is hidden on phones; this keeps the outline in order. */}
            <h2 className="sr-only">Results</h2>
            {children}
          </div>

          <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} className="mt-10" />
        </div>
      </Container>
    </>
  )
}
