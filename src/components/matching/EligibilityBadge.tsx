import { CircleAlert, CircleCheck, CircleDashed, CircleX } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { EligibilityStatus } from '@/features/matching/types'

const STATUS = {
  meets: { label: 'Meets requirements', icon: CircleCheck, variant: 'success' },
  potentially_meets: {
    label: 'Potentially meets requirements',
    icon: CircleAlert,
    variant: 'warning',
  },
  insufficient_information: {
    label: 'Insufficient information',
    icon: CircleDashed,
    variant: 'neutral',
  },
  does_not_meet: { label: 'Does not meet requirements', icon: CircleX, variant: 'danger' },
} as const

/** Whether the student meets the requirements on record. Separate from the match score. */
export function EligibilityBadge({
  status,
  className,
}: {
  status: EligibilityStatus
  className?: string
}) {
  const { label, icon: Icon, variant } = STATUS[status]
  return (
    <Badge variant={variant} size="md" className={className}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  )
}
