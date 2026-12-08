import { ShieldX, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/ui/feedback'
import { hasRole, useAuth, type AppRole } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-ink-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

/**
 * Shows a page only to people with `role`. The database refuses everyone else
 * anyway; this just explains it instead of showing an error.
 */
export function RoleOnly({
  role,
  title,
  children,
}: {
  role: AppRole
  title: string
  children: ReactNode
}) {
  const { roles } = useAuth()
  if (hasRole(roles, role)) return <>{children}</>
  return (
    <div className="mx-auto max-w-3xl">
      <title>{`${title} | Uniquest admin`}</title>
      <EmptyState
        icon={ShieldX}
        titleAs="h1"
        title={`${title} is for administrators`}
        description="Ask an administrator if you need something changed here."
        className="bg-white"
      />
    </div>
  )
}

export function Panel({
  id,
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
}: {
  id: string
  title: string
  description?: ReactNode
  icon?: LucideIcon
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        'min-w-0 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-6',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
          {Icon && (
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lavender text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-base font-bold text-ink">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-ink-secondary">{description}</p>}
          </div>
        </div>
        {actions}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** One figure with its label. */
export function Stat({
  label,
  value,
  tone = 'ink',
}: {
  label: string
  value: ReactNode
  tone?: 'ink' | 'warning' | 'success'
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-ink-secondary">{label}</dt>
      <dd
        className={cn(
          'text-lg font-bold tracking-tight',
          tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : 'text-ink',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
