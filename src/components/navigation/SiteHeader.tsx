import { ArrowRight, ChevronDown, Menu } from 'lucide-react'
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

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const signedIn = useAuth().status === 'signed_in'
  const scrolled = useScrolled()

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div
        className={cn(
          'pointer-events-auto mx-auto flex h-16 w-full max-w-[1432px] items-center gap-4 rounded-2xl border px-3 pl-4 transition-[background-color,box-shadow,border-color] duration-300 sm:h-[4.25rem] sm:px-4 sm:pl-6 lg:gap-8',
          scrolled
            ? 'border-line/80 bg-white/85 shadow-lift backdrop-blur-xl'
            : 'border-white/70 bg-white/80 shadow-soft backdrop-blur-lg',
        )}
      >
        <Link to={paths.home} className="shrink-0 rounded-xl" aria-label="Uniquest home">
          <Logo size={34} />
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

        {/* Mobile navigation */}
        <div className="ml-auto flex items-center gap-1 lg:hidden">
          <LanguageMenu compact />
          {signedIn && <AccountMenu />}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <Menu aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent title="Menu" hideTitle header={<Logo size={30} />}>
              <nav aria-label="Mobile" className="mt-3">
                <p className="px-1 pb-2 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase">
                  Explore
                </p>
                <ul className="flex flex-col gap-1">
                  {EXPLORE_NAV.map(({ label, to, icon: Icon }) => (
                    <li key={to}>
                      <SheetClose asChild>
                        <NavLink
                          to={to}
                          className={({ isActive }) =>
                            cn(
                              'flex h-12 items-center gap-3 rounded-xl px-3 text-base font-medium transition-colors',
                              isActive
                                ? 'bg-lavender-soft text-primary'
                                : 'text-ink hover:bg-lavender-soft',
                            )
                          }
                        >
                          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-lavender text-primary">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          {label}
                        </NavLink>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 px-1 pb-2 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-secondary uppercase">
                  Plan
                </p>
                <ul className="flex flex-col gap-1">
                  {PRIMARY_NAV.filter((i) => i.to !== paths.scholarships).map((item) => (
                    <li key={item.to}>
                      <SheetClose asChild>
                        <NavLink
                          to={item.to}
                          className={({ isActive }) =>
                            cn(
                              'flex h-12 items-center rounded-xl px-3 text-base font-medium transition-colors',
                              isActive
                                ? 'bg-lavender-soft text-primary'
                                : 'text-ink hover:bg-lavender-soft',
                            )
                          }
                        >
                          {item.label}
                        </NavLink>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>
              {!signedIn && (
                <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
                  <SheetClose asChild>
                    <Button asChild size="lg">
                      <Link to={paths.register}>
                        Get Started
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </SheetClose>
                  <SheetClose asChild>
                    <Button asChild variant="outline" size="lg">
                      <Link to={paths.login}>Log in</Link>
                    </Button>
                  </SheetClose>
                </div>
              )}
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
