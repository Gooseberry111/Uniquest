import { CircleAlert, CircleHelp, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Verification } from '@/types/catalog'
import { describeFreshness } from '@/utils/format'

/** Shows whether a record is verified, and when. Outdated data is clearly flagged. */
export function VerificationBadge({
  verification,
  className,
}: {
  verification: Verification
  className?: string
}) {
  const freshness = describeFreshness(verification.status, verification.lastVerifiedAt)
  if (freshness.kind === 'verified') {
    return (
      <Badge variant="success" className={className}>
        <ShieldCheck aria-hidden="true" />
        {freshness.label}
      </Badge>
    )
  }
  if (freshness.kind === 'due') {
    return (
      <Badge variant="warning" className={className}>
        <CircleAlert aria-hidden="true" />
        {freshness.label}
      </Badge>
    )
  }
  return (
    <Badge variant="neutral" className={className}>
      <CircleHelp aria-hidden="true" />
      {freshness.label}
    </Badge>
  )
}

/** Muted note for a value that is not on record. Never fills gaps with guesses. */
export function Unavailable({ children = 'Not available yet' }: { children?: string }) {
  return <span className="text-sm text-ink-secondary italic">{children}</span>
}
