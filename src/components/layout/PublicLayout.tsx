import { Outlet } from 'react-router'
import { CompareBar } from '@/components/comparison/CompareBar'
import { MobileTabBar } from '@/components/navigation/MobileTabBar'
import { SiteHeader } from '@/components/navigation/SiteHeader'
import { NoticeBar } from './NoticeBar'
import { RestoreScroll } from './RestoreScroll'
import { RouteProgressBar } from './RouteProgressBar'
import { SiteFooter } from './SiteFooter'

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-[70] rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <RouteProgressBar />
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="flex flex-1 flex-col pt-(--header-space) focus:outline-none"
      >
        <Outlet />
      </main>
      <SiteFooter />
      <CompareBar />
      <MobileTabBar />
      <NoticeBar />
      <RestoreScroll />
    </div>
  )
}
