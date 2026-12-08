import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, MailCheck, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { z } from '@/lib/zod'
import { AuthNotice, UnavailableNotice } from '@/components/auth/AuthNotice'
import { AuthShell } from '@/components/auth/AuthShell'
import { PasswordRules } from '@/components/auth/PasswordRules'
import { ResendConfirmation } from '@/components/auth/ResendConfirmation'
import { Redirecting } from '@/components/auth/Redirecting'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { signUp } from '@/features/authentication/auth-actions'
import { safeRedirect, toAuthError, useAuth } from '@/features/authentication/auth-context'
import { emailSchema, fullNameSchema, newPasswordSchema } from '@/features/authentication/password'
import { paths } from '@/routes/paths'

const schema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: newPasswordSchema,
})

const PANEL = {
  panelTitle: 'One profile. Universities that fit it.',
  points: [
    'Takes a minute. Add your grades and budget when you’re ready',
    'Only you can see what you tell us',
    'Delete your account and data whenever you want',
  ],
} as const

export default function RegisterPage() {
  const { status } = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { register, control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '' },
  })
  const { errors, isSubmitting } = formState
  const password = useWatch({ control, name: 'password' })

  // Already signed in, or signed in straight away because confirmation is off.
  if (status === 'signed_in')
    return <Redirecting to={safeRedirect(params.get('next'), paths.welcome)} />

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      if ((await signUp(values)) === 'confirm_email') setSentTo(values.email)
    } catch (e) {
      setError(toAuthError(e).message)
    }
  })

  if (sentTo)
    return (
      <AuthShell
        {...PANEL}
        documentTitle="Check your email"
        icon={MailCheck}
        title="Check your email"
        subtitle={
          <>
            We’ve sent a link to <strong className="font-semibold text-ink">{sentTo}</strong>. Open
            it on this device to confirm your address and finish setting up.
          </>
        }
      >
        <div className="mt-7 flex flex-col gap-5">
          <p className="text-sm text-ink-secondary">
            Nothing after a few minutes? Look in your spam folder. If you already have an account
            with this address, no new one is created:{' '}
            <Link to={paths.login} className="font-semibold text-primary hover:underline">
              log in
            </Link>{' '}
            or{' '}
            <Link to={paths.forgotPassword} className="font-semibold text-primary hover:underline">
              reset your password
            </Link>
            .
          </p>
          <ResendConfirmation email={sentTo} />
          <Button variant="link" className="self-start" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </AuthShell>
    )

  return (
    <AuthShell
      {...PANEL}
      documentTitle="Create your account"
      icon={UserPlus}
      title="Create your free account"
      subtitle={
        <>
          Already have one?{' '}
          <Link to={paths.login} className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <UnavailableNotice />
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
        {error && <AuthNotice tone="error">{error}</AuthNotice>}
        <Field label="Full name" error={errors.fullName?.message}>
          <Input autoComplete="name" {...register('fullName')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            {...register('email')}
          />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </Field>
        <PasswordRules value={password} />
        <Button
          type="submit"
          size="lg"
          loading={isSubmitting || status === 'loading'}
          disabled={status === 'unavailable'}
          className="group"
        >
          Create account
          <ArrowRight
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
        <p className="text-[0.8125rem] text-ink-secondary">
          We use your details only to run your account. Read{' '}
          <Link to={paths.privacy} className="font-semibold text-primary hover:underline">
            how we use your data
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  )
}
