import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

export interface Column {
  key: string
  name: string
  to: string
  /** Small line under the name. */
  detail: ReactNode
  onRemove: () => void
}

export interface ComparisonRow {
  label: string
  /** One cell per column. Null is shown as "Not on record". */
  cells: (ReactNode | null)[]
  /** Which columns to mark, e.g. the lowest price. */
  best?: boolean[]
}

export interface ComparisonGroup {
  title: string
  rows: ComparisonRow[]
}

const missing = <span className="text-ink-secondary">Not on record</span>

/**
 * Side-by-side table. On small screens it scrolls sideways while the row labels
 * stay in place.
 */
export function ComparisonTable({
  caption,
  columns,
  groups,
}: {
  caption: string
  columns: readonly Column[]
  groups: readonly ComparisonGroup[]
}) {
  const label =
    'sticky left-0 z-10 w-28 border-r border-line px-3 py-3.5 text-left align-top text-xs sm:w-48 sm:px-5 sm:text-sm'
  return (
    <div
      className="overflow-x-auto rounded-[1.5rem] border border-line bg-white shadow-soft"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table
        className="w-full table-fixed border-separate border-spacing-0 text-sm"
        style={{ minWidth: `${7 + columns.length * 13}rem` }}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <td className={cn(label, 'border-b bg-surface')} />
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className="border-b border-line bg-surface p-4 text-left align-top sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={c.to}
                    className="text-base leading-snug font-bold tracking-tight text-ink hover:text-primary hover:underline"
                  >
                    {c.name}
                  </Link>
                  <button
                    type="button"
                    onClick={c.onRemove}
                    aria-label={`Remove ${c.name}`}
                    className="-mt-1.5 -mr-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-lavender-soft hover:text-danger"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-1 text-sm font-normal text-ink-secondary">{c.detail}</div>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.title}>
            <tr>
              <th
                scope="colgroup"
                colSpan={columns.length + 1}
                className="border-b border-line bg-lavender-soft px-3 py-2.5 text-left text-xs font-bold text-primary sm:px-5"
              >
                <span className="sticky left-3 sm:left-5">{g.title}</span>
              </th>
            </tr>
            {g.rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className={cn(label, 'border-b bg-white font-semibold text-ink')}>
                  {r.label}
                </th>
                {r.cells.map((cell, i) => (
                  <td
                    key={columns[i]!.key}
                    className="border-b border-line px-4 py-3.5 align-top break-words text-ink sm:px-5"
                  >
                    {cell ?? missing}
                    {cell !== null && r.best?.[i] && (
                      <span className="mt-1.5 block w-fit rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                        Lowest
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
