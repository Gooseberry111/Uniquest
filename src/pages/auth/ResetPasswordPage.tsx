import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound, TimerOff } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { z } from '@/lib/zod'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { AuthShell } from '@/components/auth/AuthShell'
import { PasswordRules } from '@/components/auth/PasswordRules'
import { Redirecting } from '@/components/auth/Redirecting'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Spinner } from '@/components/ui/feedback'
import { PasswordInput } from '@/components/ui/password-input'
import { setNewPassword } from '@/features/authentication/auth-actions'
import { toAuthError, useAuth } from '@/features/authentication/auth-context'
import { passwordRecovery } from '@/features/authentication/auth-link'
import { newPasswordSchema } from '@/features/authentication/password'
import { paths } from '@/routes/paths'

const schema = z.object({ password: newPasswordSchema })

const PANEL = {
  panelTitle: 'Almost there.',
  points: ['Use a password you don’t use anywhere else', 'A password manager can remember it'],
} as const

export default function ResetPasswordPage() {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [recovering] = useState(passwordRecovery.isActive)
  const { register, control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: '' },
  })
  const password = useWatch({ control, name: 'password' })

  if (status === 'loading')
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Spinner className="size-7" label="Checking your link" />
      </div>
    )

  if (status !== 'signed_in' || !recovering) {
    // Signed in normally: changing a password needs the current one.
    if (status === 'signed_in') return <Redirecting to={paths.dashboardSettings} />
    return (
      <AuthShell
        {...PANEL}
        documentTitle="Link needed"
        icon={TimerOff}
        title="You need a new link"
        subtitle="Password links work once, expire soon, and open only in the browser you asked from."
      >
        <Button asChild size="lg" className="mt-7">
          <Link to={paths.forgotPassword}>Send me a new link</Link>
        </Button>
      </AuthShell>
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      await setNewPassword(values.password)
      passwordRecovery.end()
      navigate(paths.dashboard, { replace: true })
    } catch (e) {
      setError(toAuthError(e).message)
    }
  })

  return (
    <AuthShell
      {...PANEL}
      documentTitle="Choose a new password"
      icon={KeyRound}
      title="Choose a new password"
      subtitle={user?.email && `For ${user.email}`}
    >
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
        {error && <AuthNotice tone="error">{error}</AuthNotice>}
        {/* Lets password managers save the new password against the right account. */}
        <input
          type="email"
          autoComplete="username"
          value={user?.email ?? ''}
          readOnly
          hidden
          aria-hidden="true"
        />
        <Field label="New password" error={formState.errors.password?.message}>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </Field>
        <PasswordRules value={password} />
        <Button type="submit" size="lg" loading={formState.isSubmitting}>
          Save new password
        </Button>
      </form>
    </AuthShell>
  )
}
