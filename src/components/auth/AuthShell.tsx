import { ShieldCheck, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { LogoMark } from '@/components/brand/Logo'
import { Container } from '@/components/layout/Container'

export interface AuthShellProps {
  /** Browser tab title. */
  documentTitle: string
  icon: LucideIcon
  title: string
  subtitle?: ReactNode
  /** Headline and points on the purple panel (desktop only). */
  panelTitle: ReactNode
  points: readonly string[]
  children: ReactNode
}

/** Split card used by every sign-in, sign-up and password page. */
export function AuthShell({
  documentTitle,
  icon: Icon,
  title,
  subtitle,
  panelTitle,
  points,
  children,
}: AuthShellProps) {
  return (
    <>
      <title>{`${documentTitle} | Uniquest`}</title>
      <section className="relative isolate -mt-(--header-space) flex flex-1 items-center bg-hero-gradient pt-(--header-space)">
        <Container className="py-10 sm:py-16">
          <div className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-[2rem] border border-white bg-white shadow-lift lg:grid-cols-[1fr_1.1fr]">
            <div className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-primary-deep p-10 text-white lg:flex">
              <div
                aria-hidden="true"
                className="absolute -top-24 -right-24 size-80 rounded-full bg-primary-bright/50 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-32 -left-20 size-80 rounded-full bg-primary/60 blur-3xl"
              />
              <LogoMark size={44} tone="inverse" className="relative" />
              <div className="relative">
                <h2 className="text-3xl leading-tight font-bold tracking-tight">{panelTitle}</h2>
                <ul className="mt-8 flex flex-col gap-3.5">
                  {points.map((b) => (
                    <li key={b} className="flex items-start gap-3 text-[0.9375rem] text-white/85">
                      <ShieldCheck
                        className="mt-0.5 size-5 shrink-0 text-lavender"
                        aria-hidden="true"
                      />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="relative text-sm text-white/70">
                Free for students. Your data is never sold.
              </p>
            </div>
            <div className="p-6 sm:p-10">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-lavender text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h1 className="mt-5 text-[1.75rem] leading-tight font-bold tracking-tight text-ink">
                {title}
              </h1>
              {subtitle && <div className="mt-1.5 text-sm text-ink-secondary">{subtitle}</div>}
              {children}
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
