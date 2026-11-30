import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { LogoMark } from '@/components/brand/Logo'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { paths } from '@/routes/paths'

export function FinalCta() {
  return (
    <section aria-labelledby="cta-heading" className="pt-4 pb-16 sm:pb-24">
      <Container>
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-primary-deep px-6 py-14 text-center sm:px-12 sm:py-20">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-dot-grid [mask-image:radial-gradient(70%_70%_at_50%_50%,#000,transparent)] opacity-30"
          />
          <div
            aria-hidden="true"
            className="absolute -top-32 left-1/2 -z-10 size-[28rem] -translate-x-1/2 rounded-full bg-primary-bright/50 blur-3xl"
          />
          <LogoMark
            size={260}
            tone="inverse"
            className="pointer-events-none absolute -right-12 -bottom-16 -z-10 opacity-[0.07] sm:-right-6"
          />
          <h2
            id="cta-heading"
            className="mx-auto max-w-2xl text-[2rem] leading-[1.1] font-bold tracking-[-0.03em] text-white sm:text-5xl"
          >
            Your next chapter starts with the right shortlist.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
            Tell us what you’re looking for and we’ll show you where you fit, with every requirement
            and cost laid out clearly.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="group bg-white bg-none text-primary-deep shadow-lift hover:bg-lavender-soft hover:brightness-100"
            >
              <Link to={paths.findMyUniversity}>
                Find my university
                <ArrowRight
                  className="transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 bg-white/5 text-white hover:border-white/60 hover:bg-white/10"
            >
              <Link to={paths.universities}>Explore universities</Link>
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
