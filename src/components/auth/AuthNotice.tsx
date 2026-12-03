import type { ReactNode } from 'react'
import { useAuth } from '@/features/authentication/auth-context'
import { cn } from '@/lib/utils'

const TONES = {
  error: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
} as const

export function AuthNotice({
  tone,
  children,
  className,
}: {
  tone: keyof typeof TONES
  children: ReactNode
  className?: string
}) {
  return (
    <p
      role={tone === 'success' ? 'status' : 'alert'}
      className={cn('rounded-xl px-4 py-3 text-sm font-medium', TONES[tone], className)}
    >
      {children}
    </p>
  )
}

/** Shown on account pages when the app has no database connection. */
export function UnavailableNotice() {
  const { status } = useAuth()
  if (status !== 'unavailable') return null
  return (
    <AuthNotice tone="warning" className="mt-6">
      Accounts aren’t available right now because the database connection hasn’t been configured.
    </AuthNotice>
  )
}
