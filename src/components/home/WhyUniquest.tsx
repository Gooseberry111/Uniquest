import { CheckCircle2, HeartHandshake, ListChecks, ShieldCheck, Wallet } from 'lucide-react'
import { Container } from '@/components/layout/Container'
import { SectionHeading } from '@/components/layout/SectionHeading'

function EligibilityPreview() {
  return (
    <div
      aria-hidden="true"
      className="mt-8 flex flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3 rounded-xl bg-white/95 px-3.5 py-3">
        <span className="text-xs font-medium text-ink-secondary">Eligibility</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
          <CheckCircle2 className="size-3.5" />
          Meets requirements
        </span>
      </div>
      <div className="rounded-xl bg-white/95 px-3.5 py-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink-secondary">Preference match</span>
          <span className="font-semibold text-primary">Separate score</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-lavender">
          <div className="h-full w-[72%] rounded-full bg-brand-gradient" />
        </div>
      </div>
    </div>
  )
}

const SMALL_TILES = [
  {
    icon: ShieldCheck,
    title: 'Sourced and dated',
    text: 'Fees, deadlines and requirements link back to official sources, with the date they were last verified.',
  },
  {
    icon: Wallet,
    title: 'The real cost, in your currency',
    text: 'Tuition sits next to estimated living costs, with indicative conversions and the exchange rate date.',
  },
  {
    icon: ListChecks,
    title: 'Every step in one place',
    text: 'Shortlist, compare, track deadlines and manage your applications without spreadsheets.',
  },
  {
    icon: HeartHandshake,
    title: 'Free for students',
    text: 'No fees to search, save or plan. Your personal data is never sold.',
  },
] as const

export function WhyUniquest() {
  return (
    <section aria-labelledby="why-heading" className="py-16 sm:py-24">
      <Container>
        <SectionHeading
          eyebrow="Why students use Uniquest"
          title={<span id="why-heading">Built for one of life’s biggest decisions</span>}
          description="Uniquest is designed around honesty: clear sources, clear costs, and a clear line between what you want and what you qualify for."
        />
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2">
          <article className="relative overflow-hidden rounded-[1.5rem] bg-primary-deep p-7 text-white sm:p-9 md:col-span-2 lg:row-span-2">
            <div
              aria-hidden="true"
              className="absolute -top-24 -right-24 size-72 rounded-full bg-primary-bright/50 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-32 -left-16 size-72 rounded-full bg-primary/60 blur-3xl"
            />
            <div className="relative">
              <p className="text-[0.8125rem] font-semibold tracking-wide text-lavender uppercase">
                Transparent matching
              </p>
              <h3 className="mt-3 max-w-md text-2xl font-bold tracking-tight sm:text-[1.75rem] sm:leading-tight">
                Eligibility and preference match, never confused.
              </h3>
              <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-white/75">
                Every recommendation shows whether you appear to meet the published entry
                requirements, separately from how well it fits your preferences. A strong match
                never implies admission.
              </p>
              <EligibilityPreview />
            </div>
          </article>
          {SMALL_TILES.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="group rounded-[1.5rem] border border-line bg-white p-6 shadow-soft transition-[border-color,box-shadow] duration-300 hover:border-primary/25 hover:shadow-lift"
            >
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-lavender text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-base font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{text}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  )
}
