import { Info } from 'lucide-react'
import { DataTable, SourceNote } from '@/components/detail/DetailLayout'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { tableCell, tableHeadCell } from '@/components/ui/variants'
import {
  BILLING_PERIOD_LABEL,
  LIVING_COST_LABEL,
  STUDENT_CATEGORY_LABEL,
} from '@/constants/catalog'
import type { LivingCost, TuitionFee } from '@/types/catalog'
import { formatMoney } from '@/utils/format'

const CATEGORY_ORDER = { international: 0, eu_eea: 1, domestic: 2 } as const

/** Tuition by student category, exactly as published (no conversion, no assumptions). */
export function TuitionTable({ fees, caption }: { fees: readonly TuitionFee[]; caption: string }) {
  const sorted = [...fees].sort(
    (a, b) =>
      b.academicYear.localeCompare(a.academicYear) ||
      CATEGORY_ORDER[a.studentCategory] - CATEGORY_ORDER[b.studentCategory],
  )
  return (
    <DataTable caption={caption}>
      <thead>
        <tr>
          <th scope="col" className={tableHeadCell}>
            Student category
          </th>
          <th scope="col" className={tableHeadCell}>
            Fee
          </th>
          <th scope="col" className={tableHeadCell}>
            Billed
          </th>
          <th scope="col" className={tableHeadCell}>
            Academic year
          </th>
          <th scope="col" className={tableHeadCell}>
            Status
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((fee) => (
          <tr key={fee.id}>
            <th scope="row" className={`${tableCell} font-semibold`}>
              {STUDENT_CATEGORY_LABEL[fee.studentCategory]}
            </th>
            <td className={`${tableCell} font-semibold`}>
              {fee.amount === 0 ? 'No tuition fee' : formatMoney(fee.amount, fee.currency)}
              <span className="ml-1 text-xs font-normal text-ink-secondary">{fee.currency}</span>
              {fee.notes && (
                <p className="mt-1 text-xs font-normal text-ink-secondary">{fee.notes}</p>
              )}
            </td>
            <td className={tableCell}>{BILLING_PERIOD_LABEL[fee.billingPeriod]}</td>
            <td className={tableCell}>{fee.academicYear}</td>
            <td className={tableCell}>
              <VerificationBadge verification={fee.verification} />
            </td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}

const range = (min: number, max: number, currency: string) =>
  max > min
    ? `${formatMoney(min, currency)} to ${formatMoney(max, currency)}`
    : formatMoney(min, currency)

/** Monthly living cost ranges with their source and verification date. */
export function LivingCostTable({
  costs,
  caption,
}: {
  costs: readonly LivingCost[]
  caption: string
}) {
  const monthlyTotal = costs.reduce(
    (acc, c) =>
      acc.currency === c.currency
        ? { ...acc, min: acc.min + c.monthlyMin, max: acc.max + c.monthlyMax }
        : { ...acc, mixed: true },
    { min: 0, max: 0, currency: costs[0]?.currency ?? 'EUR', mixed: false },
  )
  const sources = [
    ...new Map(costs.filter((c) => c.source).map((c) => [c.source!.url, c])).values(),
  ]

  return (
    <div className="flex flex-col gap-4">
      <DataTable caption={caption}>
        <thead>
          <tr>
            <th scope="col" className={tableHeadCell}>
              Category
            </th>
            <th scope="col" className={tableHeadCell}>
              Per month (estimate)
            </th>
            <th scope="col" className={tableHeadCell}>
              Applies to
            </th>
            <th scope="col" className={tableHeadCell}>
              Reference year
            </th>
          </tr>
        </thead>
        <tbody>
          {costs.map((c) => (
            <tr key={c.id}>
              <th scope="row" className={`${tableCell} font-semibold`}>
                {LIVING_COST_LABEL[c.category]}
              </th>
              <td className={tableCell}>
                {range(c.monthlyMin, c.monthlyMax, c.currency)}
                {c.notes && <p className="mt-1 text-xs text-ink-secondary">{c.notes}</p>}
              </td>
              <td className={tableCell}>{c.cityName ?? 'Country average'}</td>
              <td className={tableCell}>{c.referenceYear}</td>
            </tr>
          ))}
        </tbody>
        {!monthlyTotal.mixed && costs.length > 1 && (
          <tfoot>
            <tr>
              <th scope="row" className="px-4 py-3.5 text-left font-bold text-ink">
                Estimated total
              </th>
              <td colSpan={3} className="px-4 py-3.5 font-bold text-ink">
                {range(monthlyTotal.min, monthlyTotal.max, monthlyTotal.currency)} per month
              </td>
            </tr>
          </tfoot>
        )}
      </DataTable>
      <p className="flex items-start gap-2 rounded-xl bg-info-soft px-4 py-3 text-xs leading-relaxed text-info">
        <Info className="mt-px size-4 shrink-0" aria-hidden="true" />
        Living costs are estimates and vary by lifestyle and location. Unlike tuition, they are not
        set by the university.
      </p>
      <div className="flex flex-col gap-1">
        {sources.map((c) => (
          <SourceNote key={c.id} source={c.source} lastVerifiedAt={c.lastVerifiedAt} />
        ))}
      </div>
    </div>
  )
}
