import { Building2, Globe, GraduationCap, HandCoins, type LucideIcon } from 'lucide-react'
import { Container } from '@/components/layout/Container'
import { LAUNCH_COUNTRIES } from '@/constants/catalog'
import { usePlatformStats } from '@/features/discovery/queries'
import { formatNumber } from '@/utils/format'

interface Stat {
  icon: LucideIcon
  value: number
  label: string
}

/**
 * Platform figures. Every number is a live count of published records;
 * anything that is zero or unavailable is simply not shown. The country
 * figure falls back to the launch scope, which is product configuration.
 */
export function StatsBand() {
  const { data } = usePlatformStats()

  const stats: Stat[] = [
    { icon: Globe, value: data?.countries || LAUNCH_COUNTRIES.length, label: 'Countries' },
    { icon: Building2, value: data?.universities ?? 0, label: 'Universities' },
    { icon: GraduationCap, value: data?.programmes ?? 0, label: 'Programmes' },
    { icon: HandCoins, value: data?.scholarships ?? 0, label: 'Scholarships' },
  ].filter((s) => s.value > 0)

  return (
    <section aria-label="Uniquest in numbers" className="py-8 sm:py-10">
      <Container>
        <div className="flex flex-col gap-6 rounded-[1.5rem] border border-white bg-gradient-to-r from-lavender-soft via-[#efe9ff] to-lavender-soft px-6 py-6 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-7">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:flex sm:flex-wrap sm:items-center sm:gap-0">
            {stats.map(({ icon: Icon, value, label }, i) => (
              // A group holds only its term and value, so the icon sits inside the term.
              <div
                key={label}
                className="relative flex min-h-9 flex-col-reverse justify-center pl-[2.875rem] sm:pl-[3.125rem] sm:[&+&]:ml-16 sm:[&+&]:before:absolute sm:[&+&]:before:inset-y-0 sm:[&+&]:before:-left-8 sm:[&+&]:before:w-px sm:[&+&]:before:bg-primary/15"
              >
                <dt className="text-[0.8125rem] text-ink-secondary">
                  <Icon
                    className="absolute top-1/2 left-0 size-8 -translate-y-1/2 text-primary-deep sm:size-9"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  {label}
                </dt>
                <dd
                  className="text-xl font-bold tracking-tight text-ink sm:text-2xl"
                  data-index={i}
                >
                  {formatNumber(value)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="relative shrink-0 self-start text-lg font-semibold text-primary-deep italic sm:self-center sm:text-xl">
            Find where you <span className="text-primary">belong.</span>
            <svg
              viewBox="0 0 120 10"
              className="absolute right-0 -bottom-2 w-24 text-primary"
              aria-hidden="true"
              fill="none"
            >
              <path
                d="M2 7c30-6 70-7 116-3"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </p>
        </div>
      </Container>
    </section>
  )
}
