import { Calculator, ChevronRight, Landmark, Scale, Trophy, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { paths } from '@/routes/paths'

const ITEMS: readonly { icon: LucideIcon; lead: string; rest: string; to: string }[] = [
  { icon: Landmark, lead: 'Explore', rest: 'Top Universities', to: paths.universities },
  { icon: Scale, lead: 'Compare', rest: 'Your Options', to: paths.compare },
  { icon: Trophy, lead: 'Find Scholarships', rest: '& Funding', to: paths.scholarships },
  { icon: Calculator, lead: 'Plan Your', rest: 'Budget', to: paths.costCalculator },
]

export function QuickAccess() {
  return (
    <section aria-labelledby="quick-access-heading" className="relative z-10 lg:-mt-9">
      <h2 id="quick-access-heading" className="sr-only">
        What you can do with Uniquest
      </h2>
      <Container>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
          {ITEMS.map(({ icon: Icon, lead, rest, to }) => (
            <li key={to}>
              <Link
                to={to}
                className="group flex h-full flex-col items-start gap-3 rounded-[1.25rem] border border-white/80 bg-white/90 p-4 shadow-soft backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lift motion-reduce:hover:translate-y-0 sm:flex-row sm:items-center sm:gap-4 sm:p-5 lg:py-4"
              >
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-lavender text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white sm:size-14 lg:size-[3.25rem]">
                  <Icon className="size-6" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="flex-1 text-[0.9375rem] leading-snug text-ink sm:text-base">
                  <span className="font-semibold">{lead}</span>
                  <br />
                  <span className="text-ink/80">{rest}</span>
                </span>
                <ChevronRight
                  className="hidden size-5 text-ink/60 transition-[transform,color] duration-300 group-hover:translate-x-1 group-hover:text-primary sm:block"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}
