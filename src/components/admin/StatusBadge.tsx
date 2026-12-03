import { Archive, CircleAlert, CircleDashed, Clock3, Eye, ShieldCheck, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { STATUS_LABEL } from '@/features/admin/workflow'
import type { VerificationStatus } from '@/types/catalog'

const STYLE: Record<
  VerificationStatus,
  { variant: 'neutral' | 'info' | 'brand' | 'success' | 'danger' | 'warning'; icon: typeof Eye }
> = {
  draft: { variant: 'neutral', icon: CircleDashed },
  submitted: { variant: 'info', icon: Clock3 },
  under_review: { variant: 'brand', icon: Eye },
  verified: { variant: 'success', icon: ShieldCheck },
  rejected: { variant: 'danger', icon: XCircle },
  needs_updating: { variant: 'warning', icon: CircleAlert },
  archived: { variant: 'neutral', icon: Archive },
}

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: VerificationStatus
  size?: 'sm' | 'md'
}) {
  const { variant, icon: Icon } = STYLE[status]
  return (
    <Badge variant={variant} size={size}>
      <Icon aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Badge>
  )
}
