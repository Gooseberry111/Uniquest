import { ScrollRestoration } from 'react-router'

/**
 * Restores scroll on back and forward. React Router gives every freshly opened
 * page the same key ("default"), so without this, typing a new address in the
 * same tab would open it at the previous page's scroll position.
 */
export function RestoreScroll() {
  return (
    <ScrollRestoration
      getKey={(location) => (location.key === 'default' ? location.pathname : location.key)}
    />
  )
}
