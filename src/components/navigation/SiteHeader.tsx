import { ArrowRight, Calculator, ChevronDown, ChevronRight, Menu, Scale } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { EXPLORE_NAV, PRIMARY_NAV } from '@/constants/site'
import { useScrolled } from '@/hooks/useScrolled'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useAuth } from '@/features/authentication/auth-context'
import { AccountMenu } from './AccountMenu'
import { LanguageMenu } from './LanguageMenu'

const linkBase =
  'relative inline-flex h-10 items-center gap-1 rounded-xl px-3.5 text-[0.9375rem] font-medium transition-colors'

function ExploreMenu() {
  const { pathname } = useLocation()
  const active = EXPLORE_NAV.some((item) => pathname.startsWith(item.to))

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(
          linkBase,
          'group data-[state=open]:bg-lavender-soft data-[state=open]:text-primary',
          active ? 'text-primary' : 'text-ink hover:bg-lavender-soft hover:text-primary',
        )}
      >
        Explore
        <ChevronDown
          className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180"
          aria-hidden="true"
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={14}
          className="z-50 grid w-[34rem] grid-cols-2 gap-1 rounded-3xl border border-line bg-white/95 p-2.5 shadow-lift backdrop-blur-xl data-[state=open]:animate-fade-in"
        >
          {EXPLORE_NAV.map(({ label, to, description, icon: Icon }, index) => (
            <DropdownMenu.Item key={to} asChild>
              <Link
                to={to}
                className={cn(
                  'group/item flex items-start gap-3 rounded-2xl p-3 outline-none data-highlighted:bg-lavender-soft',
                  index === EXPLORE_NAV.length - 1 &&
                    'col-span-2 bg-lavender-soft/60 data-highlighted:bg-lavender',
                )}
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lavender text-primary transition-colors group-data-highlighted/item:bg-primary group-data-highlighted/item:text-white">
                  <Icon className="size-[1.15rem]" aria-hidden="true" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-ink">{label}</span>
                  <span className="text-[0.8125rem] leading-snug text-ink-secondary">
                    {description}
                  </span>
                </span>
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/** The planning tools, shown under Explore in the phone menu. */
const PLAN_NAV = [
  {
    label: 'Compare',
    to: paths.compare,
    icon: Scale,
  },
  {
    label: 'Cost calculator',
    to: paths.costCalculator,
    icon: Calculator,
  },
] as const

function MobileMenuLink({
  item: { label, to, icon: Icon },
}: {
  item: { label: string; to: string; icon: typeof Scale }
}) {
  return (
    <li>
      <SheetClose asChild>
        <NavLink
          to={to}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors',
              isActive ? 'bg-lavender-soft' : 'hover:bg-lavender-soft/70',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'inline-flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                  isActive ? 'bg-primary text-white' : 'bg-lavender-soft text-primary',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-[0.9375rem] font-semibold',
                  isActive ? 'text-primary' : 'text-ink',
                )}
              >
                {label}
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </>
          )}
        </NavLink>
      </SheetClose>
    </li>
  )
}

function MobileMenu({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu" className="-ml-1.5 lg:hidden">
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" title="Menu" hideTitle header={<Logo size={28} />}>
        <nav aria-label="Mobile" className="flex flex-col gap-5 pt-2">
          <div>
            <p className="px-2.5 pb-1.5 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase">
              Explore
            </p>
            <ul className="flex flex-col gap-1">
              {EXPLORE_NAV.map((item) => (
                <MobileMenuLink key={item.to} item={item} />
              ))}
            </ul>
          </div>
          <div className="border-t border-line pt-4">
            <p className="px-2.5 pb-1.5 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase">
              Plan
            </p>
            <ul className="flex flex-col gap-1">
              {PLAN_NAV.map((item) => (
                <MobileMenuLink key={item.to} item={item} />
              ))}
            </ul>
          </div>
        </nav>
        <div className="mt-6 grid grid-cols-2 gap-2 border-t border-line pt-5">
          {signedIn ? (
            <SheetClose asChild>
              <Button asChild className="col-span-2">
                <Link to={paths.dashboard}>
                  Your dashboard
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </SheetClose>
          ) : (
            <>
              <SheetClose asChild>
                <Button asChild variant="outline">
                  <Link to={paths.login}>Log in</Link>
                </Button>
              </SheetClose>
              <SheetClose asChild>
                <Button asChild>
                  <Link to={paths.register}>Get Started</Link>
                </Button>
              </SheetClose>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function SiteHeader() {
  const signedIn = useAuth().status === 'signed_in'
  const scrolled = useScrolled()

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      {/* The gap above the floating bar: blurred once the page scrolls, so the
          content passing underneath never shows through sharply. */}
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-3 bg-white/30 backdrop-blur-[6px] transition-opacity duration-300 sm:h-4',
          scrolled ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        className={cn(
          'pointer-events-auto relative mx-auto flex h-14 w-full max-w-[1432px] items-center gap-2 rounded-2xl border px-2.5 transition-[background-color,box-shadow,border-color] duration-300 sm:h-16 sm:px-4 sm:pl-5 lg:gap-8',
          scrolled
            ? 'border-line/80 bg-white/85 shadow-lift backdrop-blur-xl'
            : 'border-white/70 bg-white/80 shadow-soft backdrop-blur-lg',
        )}
      >
        <MobileMenu signedIn={signedIn} />
        <Link to={paths.home} className="shrink-0 rounded-xl" aria-label="Uniquest home">
          <Logo size={30} />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            <li>
              <ExploreMenu />
            </li>
            {PRIMARY_NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      linkBase,
                      isActive
                        ? 'text-primary'
                        : 'text-ink hover:bg-lavender-soft hover:text-primary',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-1.5 lg:flex">
          <LanguageMenu />
          <span className="mx-1.5 h-6 w-px bg-line" aria-hidden="true" />
          {signedIn ? (
            <AccountMenu />
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to={paths.login}>Log in</Link>
              </Button>
              <Button asChild className="group">
                <Link to={paths.register}>
                  Get Started
                  <ArrowRight
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </>
          )}
        </div>

        {/* Phones: language and account on the right, the menu on the left. */}
        <div className="ml-auto flex items-center gap-1 lg:hidden">
          <LanguageMenu compact />
          {signedIn && <AccountMenu />}
        </div>
      </div>
    </header>
  )
}
