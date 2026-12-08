import { GraduationCap } from 'lucide-react'
import { Container } from '@/components/layout/Container'
import { ResponsiveImage } from '@/components/media/ResponsiveImage'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useScrolled } from '@/hooks/useScrolled'
import { cn } from '@/lib/utils'
import { HeroSearch } from './HeroSearch'

const PHOTO_ALT =
  'A smiling student holding a laptop in front of historic European university architecture at golden hour'

/**
 * Flight path, plane and lilac teardrop, traced from the design reference
 * (docs/design-reference.png). Coordinates are reference pixels relative to
 * the point (680, 110) of the 1536px wide mock-up.
 */
function FlightComposition({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 230" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient
          id="hero-drop"
          x1="80"
          y1="74"
          x2="170"
          y2="220"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#BBA8F8" />
          <stop offset="1" stopColor="#A28AF5" />
        </linearGradient>
      </defs>
      {/* Teardrop behind the student, translucent so the photo reads through it */}
      <path
        d="M132 74c33 0 58 22 58 54 0 32-30 68-65 92-25-24-50-55-50-92 0-32 24-54 57-54Z"
        fill="url(#hero-drop)"
        opacity="0.7"
      />
      {/* Dashed trail leaving the plane's tail, sweeping left and down */}
      <path
        d="M74 40C46 54 16 80 12 108c-3 26 16 54 50 66"
        stroke="#7A5CF2"
        strokeWidth="2.2"
        strokeDasharray="7 6"
        strokeLinecap="round"
      />
      {/* Plane, pointing right and slightly upward */}
      <path
        transform="translate(101.5 29) rotate(-12)"
        fill="#4B22C8"
        d="M23 0c0-1.8-2.5-3-6-3H6L-5-19h-5l6 16h-11l-4.5-6H-23l2.5 7.5L-21 0l.5 1.5L-23 9h3.5l4.5-6h11l-6 16h5L6 3h11c3.5 0 6-1.2 6-3Z"
      />
    </svg>
  )
}

/** Looping dashed swirl over the sky, traced from the design reference. */
function Swirl({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 60" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3 52c37-6 77-20 109-25 12-2 18 5 16 13-2 9-8 13-12 12-8-2-11-12-7-20 7-14 25-24 41-26 15-2 26 6 26 21"
        stroke="#6B4EF0"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/*
 * Desktop composition (lg and up), measured from the reference:
 *   photo box: left 45% of the hero, 59% wide, full image aspect (1672:941),
 *   starting 3.5vw above the hero so it runs behind the floating header.
 * Decorations are positioned in percentages of that same box so they stay
 * locked to the student at every screen width.
 */
const PHOTO_BOX = 'absolute top-[-3.5vw] left-[45%] aspect-[1672/941] w-[59%]'

export function Hero() {
  // The head overlay sits above the floating header only at the top of the
  // page; once the page scrolls it fades out so it never slides over the nav.
  const scrolled = useScrolled(4)
  // One layout's photos only: a photo hidden with CSS would still be downloaded.
  const wide = useMediaQuery('(min-width: 64rem)')

  return (
    // No stacking context here on purpose: the head overlay below must be
    // able to rise above the fixed header (z-40).
    <section className="relative -mt-(--header-space) pt-(--header-space)">
      {/* Background, photograph and traced decorations (own stacking context) */}
      <div aria-hidden="true" className="absolute inset-0 isolate overflow-hidden bg-hero-gradient">
        <div className="absolute -top-24 -left-24 size-96 rounded-full bg-lavender blur-3xl" />
        <div className={`${PHOTO_BOX} hidden lg:block`}>
          <div className="absolute inset-0 hero-photo-mask">
            {wide && (
              <ResponsiveImage
                group="hero"
                name="hero"
                alt=""
                sizes="59vw"
                priority
                className="block size-full"
              />
            )}
          </div>
          <FlightComposition className="absolute top-[32%] left-[-1.2%] w-[22.1%]" />
          <Swirl className="absolute top-[31%] left-[51.5%] w-[19.5%]" />
        </div>
      </div>
      <span className="sr-only hidden lg:inline">{PHOTO_ALT}</span>

      {/* Head and hair cut out of the same photo, layered over the navigation bar.
          Pixel-aligned with the photograph underneath (same box, same mask). */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 z-[45] hidden overflow-hidden transition-opacity duration-300 lg:block',
          scrolled && 'opacity-0',
        )}
      >
        <div className={PHOTO_BOX}>
          {wide && (
            <ResponsiveImage
              group="hero"
              name="hero-head"
              alt=""
              sizes="59vw"
              priority
              className="block w-full hero-photo-mask"
              imgClassName="h-auto"
            />
          )}
        </div>
      </div>

      <Container className="relative pt-4 pb-8 sm:pt-8 lg:pt-2 lg:pb-[4rem]">
        {/* Phones and tablets: the photograph opens the page, above the heading. */}
        <div className="relative mb-7 animate-fade-in-up lg:hidden">
          <div className="aspect-[5/4] overflow-hidden rounded-[1.75rem] bg-lavender shadow-lift ring-1 ring-white sm:aspect-[16/9]">
            {!wide && (
              <ResponsiveImage
                group="hero"
                name="hero"
                alt={PHOTO_ALT}
                sizes="(min-width: 640px) 90vw, 100vw"
                priority
                className="block size-full"
                imgClassName="object-[30%_35%]"
              />
            )}
          </div>
          <FlightComposition className="absolute -bottom-8 -left-1 w-20 sm:w-24" />
        </div>
        <div className="flex max-w-[36rem] animate-fade-in-up flex-col items-start">
          <span className="inline-flex items-center gap-2 rounded-full bg-lavender px-3.5 py-1.5 text-[0.8125rem] font-semibold text-primary">
            <GraduationCap className="size-4" aria-hidden="true" />
            Find your ideal university
          </span>

          <h1 className="mt-4 text-[2.85rem] leading-[0.95] font-extrabold tracking-[-0.045em] text-ink sm:text-[3.75rem] xl:text-[4.5rem]">
            Find where <br />
            you <span className="text-brand-gradient pr-1">belong.</span>
          </h1>

          <p className="mt-4 max-w-[29rem] text-[1.0625rem] leading-snug text-ink sm:text-[1.25rem]">
            Discover the best universities, compare options, and plan your academic journey,
            worldwide.
          </p>
        </div>

        <HeroSearch className="relative z-10 mt-6 w-full animate-fade-in-up [animation-delay:120ms] lg:mt-5 lg:max-w-[49.5rem]" />
      </Container>
    </section>
  )
}
