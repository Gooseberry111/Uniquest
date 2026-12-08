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

/*
 * Phones and tablets: the photograph fills the top of the page behind the
 * floating header, zoomed so the student fills the frame, with her hair rising
 * just over the header between the logo and the icons. Same image aspect, so
 * the head cut-out lines up with the photo exactly as on desktop.
 */
const MOBILE_BOX =
  'absolute top-[-17vw] left-[-6vw] aspect-[1672/941] w-[230vw] sm:top-[-7vw] sm:left-0 sm:w-[120vw]'
/** How much of the photo shows on phones and tablets. */
const MOBILE_PHOTO_HEIGHT = 'h-[116vw] sm:h-[62vw]'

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
        {wide ? (
          <div className={PHOTO_BOX}>
            <div className="absolute inset-0 hero-photo-mask">
              <ResponsiveImage
                group="hero"
                name="hero"
                alt=""
                sizes="59vw"
                priority
                className="block size-full"
              />
            </div>
            <FlightComposition className="absolute top-[32%] left-[-1.2%] w-[22.1%]" />
            <Swirl className="absolute top-[31%] left-[51.5%] w-[19.5%]" />
          </div>
        ) : (
          <div
            className={cn(
              'absolute inset-x-0 top-0 overflow-hidden rounded-b-[2rem] bg-primary-deep',
              MOBILE_PHOTO_HEIGHT,
            )}
          >
            <div className={MOBILE_BOX}>
              <ResponsiveImage
                group="hero"
                name="hero"
                alt=""
                sizes="(min-width: 640px) 120vw, 230vw"
                priority
                className="block size-full"
              />
            </div>
            {/* Softens the busy lower part of the photo where the heading sits. */}
            <div className="absolute inset-x-0 bottom-0 h-[58%] [mask-image:linear-gradient(to_top,#000_55%,transparent)] backdrop-blur-[6px]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#190a4f]/90 via-[#190a4f]/35 via-45% to-transparent to-70%" />
          </div>
        )}
      </div>
      <span className="sr-only">{PHOTO_ALT}</span>

      {/* Head and hair cut out of the same photo, layered over the navigation bar.
          Pixel-aligned with the photograph underneath (same box, same mask). */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 z-[45] overflow-hidden transition-opacity duration-300',
          scrolled && 'opacity-0',
        )}
      >
        <div className={wide ? PHOTO_BOX : MOBILE_BOX}>
          <ResponsiveImage
            group="hero"
            name="hero-head"
            alt=""
            sizes={wide ? '59vw' : '(min-width: 640px) 120vw, 230vw'}
            priority
            className={cn('block w-full', wide && 'hero-photo-mask')}
            imgClassName="h-auto"
          />
        </div>
      </div>

      <Container className="relative pb-8 lg:pt-2 lg:pb-[4rem]">
        {/* On phones and tablets the heading sits on the lower part of the photo. */}
        <div
          className={cn(
            'flex max-w-[36rem] animate-fade-in-up flex-col items-start justify-end pb-7',
            'min-h-[calc(116vw-var(--header-space))] sm:min-h-[calc(62vw-var(--header-space))] lg:min-h-0 lg:justify-start lg:pb-0',
          )}
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur-md lg:bg-lavender lg:px-3.5 lg:py-1.5 lg:text-[0.8125rem] lg:text-primary lg:ring-0">
            <GraduationCap className="size-4" aria-hidden="true" />
            Find your ideal university
          </span>

          <h1 className="mt-3 text-[2.6rem] leading-[0.95] font-extrabold tracking-[-0.045em] text-white [text-shadow:0_2px_24px_rgb(20_8_70/0.35)] sm:text-[3.5rem] lg:mt-4 lg:text-[3.75rem] lg:text-ink lg:[text-shadow:none] xl:text-[4.5rem]">
            Find where <br />
            you <span className="pr-1 text-[#d8ccff] lg:text-brand-gradient">belong.</span>
          </h1>

          <p className="mt-3 max-w-[29rem] text-base leading-snug text-white/90 sm:text-lg lg:mt-4 lg:text-[1.25rem] lg:text-ink">
            Discover the best universities, compare options, and plan your academic journey,
            worldwide.
          </p>
        </div>

        <HeroSearch className="relative z-10 mt-5 w-full animate-fade-in-up [animation-delay:120ms] lg:mt-5 lg:max-w-[49.5rem]" />
      </Container>
    </section>
  )
}
