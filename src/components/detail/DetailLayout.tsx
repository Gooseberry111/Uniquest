import { ChevronRight, ExternalLink, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { Skeleton } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'

export interface Crumb {
  label: string
  to?: string
}

export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-ink-secondary">
        {items.map((item, i) => (
          <li key={item.label} className="inline-flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden="true" />}
            {item.to ? (
              <Link to={item.to} className="rounded hover:text-primary">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="max-w-[16rem] truncate font-medium text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Lavender page header used by every detail page. */
export function DetailHeader({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'relative isolate -mt-(--header-space) overflow-hidden bg-hero-gradient pt-(--header-space)',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-dot-grid [mask-image:linear-gradient(to_bottom,#000,transparent)] opacity-40"
      />
      <div
        aria-hidden="true"
        className="absolute -top-24 right-[-8%] -z-10 size-[30rem] rounded-full bg-primary-bright/15 blur-3xl"
      />
      {/* Fades into the page below, so the colour never ends in a hard line. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-linear-to-t from-white to-transparent"
      />
      <Container className="pt-6 pb-10 sm:pt-10 sm:pb-12">{children}</Container>
    </section>
  )
}

export interface SectionLink {
  id: string
  label: string
}

/** Sticky in-page navigation that highlights the section in view. */
export function SectionNav({ sections }: { sections: readonly SectionLink[] }) {
  const [active, setActive] = useState(sections[0]?.id)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-30% 0px -60% 0px' },
    )
    for (const s of sections) {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav
      aria-label="On this page"
      className="sticky top-(--header-space) z-30 -mx-4 border-b border-line bg-white/85 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:border lg:px-2 lg:shadow-soft"
    >
      <ul className="scroll-rail flex gap-1 overflow-x-auto py-2">
        {sections.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'location' : undefined}
              className={cn(
                'inline-flex h-9 items-center rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
                active === s.id
                  ? 'bg-primary text-white'
                  : 'text-ink-secondary hover:bg-lavender-soft hover:text-primary',
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function DetailSection({
  id,
  title,
  icon: Icon,
  children,
  action,
}: {
  id: string
  title: string
  icon?: LucideIcon
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-44 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-7"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2
          id={`${id}-title`}
          className="flex items-center gap-3 text-xl font-bold tracking-tight text-ink"
        >
          {Icon && (
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-lavender text-primary">
              <Icon className="size-[1.1rem]" aria-hidden="true" />
            </span>
          )}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export interface Fact {
  label: string
  value: ReactNode
  icon?: LucideIcon
}

export function FactGrid({ facts, className }: { facts: readonly Fact[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4', className)}>
      {facts.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-soft backdrop-blur"
        >
          <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
            {Icon && <Icon className="size-3.5 text-primary" aria-hidden="true" />}
            {label}
          </dt>
          <dd className="mt-1.5 text-[0.9375rem] font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Honest placeholder for data that has not been verified or published. */
export function NotOnRecord({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line bg-surface px-4 py-5 text-sm leading-relaxed text-ink-secondary">
      {children}
    </p>
  )
}

export function Prose({ text }: { text: string }) {
  return (
    <div className="flex max-w-3xl flex-col gap-3 text-[0.9375rem] leading-relaxed text-ink/85">
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>{para}</p>
      ))}
    </div>
  )
}

export function ExternalButton({
  href,
  children,
  variant = 'primary',
}: {
  href: string
  children: ReactNode
  variant?: 'primary' | 'outline'
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-[background-color,box-shadow,filter]',
        variant === 'primary'
          ? 'bg-brand-gradient text-white shadow-glow hover:brightness-110'
          : 'border border-line bg-white text-ink hover:border-primary/40 hover:bg-lavender-soft hover:text-primary',
      )}
    >
      {children}
      <ExternalLink className="size-4" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

export function SourceNote({
  source,
  lastVerifiedAt,
}: {
  source: { name: string; url: string } | null
  lastVerifiedAt?: string | null
}) {
  if (!source) return null
  return (
    <p className="text-xs text-ink-secondary">
      Source:{' '}
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-primary underline-offset-2 hover:underline"
      >
        {source.name}
      </a>
      {lastVerifiedAt && (
        <>
          {' '}
          · checked{' '}
          {new Date(lastVerifiedAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </>
      )}
    </p>
  )
}

export function DetailSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="-mt-(--header-space) bg-hero-gradient pt-(--header-space)">
        <Container className="flex flex-col gap-4 pt-10 pb-12">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-5 w-1/3" />
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        </Container>
      </div>
      <Container className="flex flex-col gap-6 py-10">
        <Skeleton className="h-12 rounded-2xl" />
        <Skeleton className="h-64 rounded-[1.5rem]" />
        <Skeleton className="h-48 rounded-[1.5rem]" />
      </Container>
    </div>
  )
}

/** Small table wrapper that scrolls horizontally on narrow screens. */
export function DataTable({ children, caption }: { children: ReactNode; caption: string }) {
  return (
    // Focusable, so keyboard users can scroll it on a phone.
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="-mx-5 overflow-x-auto rounded-lg px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mx-0 sm:px-0"
    >
      <table className="w-full min-w-[36rem] border-separate border-spacing-0 text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  )
}
