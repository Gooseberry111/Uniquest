import { ArrowRight, Rocket, Search, Star, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { paths } from '@/routes/paths'

const STEPS: readonly { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Search,
    title: 'Search & Explore',
    text: 'Discover universities and programmes around the world.',
  },
  { icon: Star, title: 'Get Matched', text: 'Find the best options for your goals and budget.' },
  { icon: Rocket, title: 'Plan & Apply', text: 'Create your plan and start your application.' },
]

function StepArrow() {
  return (
    <svg
      viewBox="0 0 56 12"
      fill="none"
      aria-hidden="true"
      className="mt-9 hidden w-12 shrink-0 lg:block xl:w-14"
    >
      <path
        d="M1 6h52m0 0-5-5m5 5-5 5"
        stroke="#7046F5"
        strokeOpacity=".55"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="relative overflow-hidden pt-16 pb-6 sm:pt-24">
      <div
        aria-hidden="true"
        className="absolute top-16 -right-40 -z-10 size-[30rem] rounded-full bg-lavender/80 blur-3xl"
      />
      <Container className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-12">
        <div>
          <h2 id="how-heading" className="text-section-sm font-bold text-ink sm:text-section">
            How Uniquest Works
          </h2>
          <p className="mt-3 max-w-xs text-base leading-relaxed text-ink/75 sm:text-lg">
            Your journey to the right university in just a few simple steps.
          </p>
          <Button asChild className="group mt-6">
            <Link to={paths.register}>
              Get Started
              <ArrowRight
                className="transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        </div>

        <ol className="flex flex-col gap-6 sm:grid sm:grid-cols-3 lg:flex lg:flex-row lg:items-start lg:gap-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="lg:flex lg:flex-1 lg:items-start lg:gap-3">
              <div className="flex flex-1 items-start gap-4 sm:flex-col sm:items-center sm:text-center">
                <div className="relative shrink-0">
                  <span className="absolute -top-2 left-1/2 z-10 inline-flex size-6 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-xs font-bold text-white ring-4 ring-white">
                    {i + 1}
                  </span>
                  <span className="inline-flex size-16 items-center justify-center rounded-full bg-lavender text-primary shadow-[inset_0_0_0_6px_rgb(246_243_255)]">
                    <Icon
                      className="size-7"
                      strokeWidth={2}
                      fill="currentColor"
                      fillOpacity={0.12}
                      aria-hidden="true"
                    />
                  </span>
                </div>
                <div>
                  <h3 className="text-[1.0625rem] font-bold text-ink sm:mt-3">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{text}</p>
                </div>
              </div>
              {i < STEPS.length - 1 && <StepArrow />}
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}
