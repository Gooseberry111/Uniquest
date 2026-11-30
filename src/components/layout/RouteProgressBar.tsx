import { useNavigation } from 'react-router'

/** Thin brand-coloured bar at the top of the viewport while a route is loading. */
export function RouteProgressBar() {
  const navigation = useNavigation()
  if (navigation.state === 'idle') return null

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-lavender"
    >
      <div className="h-full w-2/5 animate-progress bg-brand-gradient" />
    </div>
  )
}
