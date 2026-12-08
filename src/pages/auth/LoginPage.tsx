import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { z } from '@/lib/zod'
import { AuthNotice, UnavailableNotice } from '@/components/auth/AuthNotice'
import { AuthShell } from '@/components/auth/AuthShell'
import { Redirecting } from '@/components/auth/Redirecting'
import { ResendConfirmation } from '@/components/auth/ResendConfirmation'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import {
  safeRedirect,
  toAuthError,
  useAuth,
  type AuthError,
} from '@/features/authentication/auth-context'
import { emailSchema } from '@/features/authentication/password'
import { paths } from '@/routes/paths'

const schema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
})

export default function LoginPage() {
  const { status, signIn } = useAuth()
  const [params] = useSearchParams()
  const next = safeRedirect(params.get('next'), paths.dashboard)
  const [error, setError] = useState<AuthError | null>(null)
  const { register, handleSubmit, getValues, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = formState

  // Also moves on after a successful login.
  if (status === 'signed_in') return <Redirecting to={next} />

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null)
    try {
      await signIn(email, password)
    } catch (e) {
      setError(toAuthError(e))
    }
  })

  const withNext = params.get('next') ? `?${new URLSearchParams({ next }).toString()}` : ''

  return (
    <AuthShell
      documentTitle="Log in"
      icon={LockKeyhole}
      title="Log in to Uniquest"
      subtitle={
        <>
          New here?{' '}
          <Link
            to={`${paths.register}${withNext}`}
            className="font-semibold text-primary hover:underline"
          >
            Create a free account
          </Link>
        </>
      }
      panelTitle={
        <>
          Welcome back.
          <br />
          Let’s keep going.
        </>
      }
      points={[
        'Your goals, grades and budget in one place',
        'Only you can see what you tell us',
        'Every fact linked to its official source',
      ]}
    >
      <UnavailableNotice />
      <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
        {error && (
          <div className="flex flex-col gap-3">
            <AuthNotice tone="error">{error.message}</AuthNotice>
            {error.code === 'email_not_confirmed' && (
              <ResendConfirmation email={getValues('email').trim()} />
            )}
          </div>
        )}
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
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </Field>
        <div className="-mt-2 text-right">
          <Link
            to={paths.forgotPassword}
            className="text-sm font-semibold text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          size="lg"
          loading={isSubmitting || status === 'loading'}
          disabled={status === 'unavailable'}
          className="group"
        >
          Log in
          <ArrowRight
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Button>
      </form>
    </AuthShell>
  )
}
