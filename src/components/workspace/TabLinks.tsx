import { Link } from 'react-router'
import { cn } from '@/lib/utils'

/** Views of one page, each with its own address. */
export function TabLinks({
  label,
  tabs,
}: {
  label: string
  tabs: readonly { label: string; to: string; active: boolean; count?: number }[]
}) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-2xl border border-line bg-white p-1 shadow-soft">
        {tabs.map((t) => (
          <li key={t.to}>
            <Link
              to={t.to}
              replace
              aria-current={t.active ? 'page' : undefined}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                t.active
                  ? 'bg-primary text-white'
                  : 'text-ink-secondary hover:bg-lavender-soft hover:text-primary',
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={cn('text-xs tabular-nums', t.active ? 'text-white/80' : '')}>
                  {t.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
