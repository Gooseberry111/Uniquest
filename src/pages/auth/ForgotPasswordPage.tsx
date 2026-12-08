import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from '@/lib/zod'
import { AuthNotice, UnavailableNotice } from '@/components/auth/AuthNotice'
import { AuthShell } from '@/components/auth/AuthShell'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { requestPasswordReset } from '@/features/authentication/auth-actions'
import { toAuthError, useAuth } from '@/features/authentication/auth-context'
import { emailSchema } from '@/features/authentication/password'
import { paths } from '@/routes/paths'

const schema = z.object({ email: emailSchema })

const PANEL = {
  panelTitle: 'It happens to everyone.',
  points: ['The link works once and expires soon', 'Nothing in your profile changes'],
} as const

export default function ForgotPasswordPage() {
  const { status } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null)
    try {
      await requestPasswordReset(email)
      setSentTo(email)
    } catch (e) {
      setError(toAuthError(e).message)
    }
  })

  const back = (
    <Link to={paths.login} className="text-sm font-semibold text-primary hover:underline">
      Back to log in
    </Link>
  )

  if (sentTo)
    return (
      <AuthShell
        {...PANEL}
        documentTitle="Check your email"
        icon={MailCheck}
        title="Check your email"
        subtitle={
          <>
            If <strong className="font-semibold text-ink">{sentTo}</strong> has a Uniquest account,
            a link to choose a new password is on its way. Open it on this device.
          </>
        }
      >
        <div className="mt-7 flex flex-col items-start gap-5">
          <Button variant="secondary" onClick={() => setSentTo(null)}>
            Try another email
          </Button>
          {back}
        </div>
      </AuthShell>
    )

  return (
    <AuthShell
      {...PANEL}
      documentTitle="Reset your password"
      icon={KeyRound}
      title="Reset your password"
      subtitle="Enter your email and we’ll send you a link to choose a new one."
    >
      <UnavailableNotice />
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
        {error && <AuthNotice tone="error">{error}</AuthNotice>}
        <Field label="Email" error={formState.errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            {...register('email')}
          />
        </Field>
        <Button
          type="submit"
          size="lg"
          loading={formState.isSubmitting}
          disabled={status === 'unavailable'}
        >
          Send the link
        </Button>
        {back}
      </form>
    </AuthShell>
  )
}
