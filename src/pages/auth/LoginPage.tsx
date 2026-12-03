import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { LogoMark } from '@/components/brand/Logo'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthError, safeRedirect, useAuth } from '@/features/authentication/auth-context'
import { paths } from '@/routes/paths'

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})
type FormValues = z.infer<typeof schema>

const BENEFITS = [
  'Save universities, programmes and scholarships',
  'Get matches that respect your budget and grades',
  'Track every application and deadline',
]

export default function LoginPage() {
  const { status, signIn } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeRedirect(params.get('next'), paths.home)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  if (status === 'signed_in') return <Navigate to={next} replace />

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null)
    try {
      await signIn(email.trim(), password)
      navigate(next, { replace: true })
    } catch (error) {
      setFormError(error instanceof AuthError ? error.message : 'Sign in failed. Please try again.')
    }
  })

  return (
    <>
      <title>Log in | Uniquest</title>
      <section className="relative isolate -mt-(--header-space) flex flex-1 items-center bg-hero-gradient pt-(--header-space)">
        <Container className="py-10 sm:py-16">
          <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-white bg-white shadow-lift lg:grid-cols-[1fr_1.1fr]">
            {/* Brand panel */}
            <div className="relative hidden flex-col justify-between overflow-hidden bg-primary-deep p-10 text-white lg:flex">
              <div
                aria-hidden="true"
                className="absolute -top-24 -right-24 size-80 rounded-full bg-primary-bright/50 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-32 -left-20 size-80 rounded-full bg-primary/60 blur-3xl"
              />
              <LogoMark size={44} tone="inverse" className="relative" />
              <div className="relative">
                <h2 className="text-3xl leading-tight font-bold tracking-tight">
                  Welcome back.
                  <br />
                  Let’s keep going.
                </h2>
                <ul className="mt-8 flex flex-col gap-3.5">
                  {BENEFITS.map((b) => (
                    <li key={b} className="flex items-start gap-3 text-[0.9375rem] text-white/85">
                      <ShieldCheck
                        className="mt-0.5 size-5 shrink-0 text-lavender"
                        aria-hidden="true"
                      />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="relative text-sm text-white/60">
                Free for students. Your data is never sold.
              </p>
            </div>

            {/* Form */}
            <div className="p-6 sm:p-10">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-lavender text-primary">
                <LockKeyhole className="size-5" aria-hidden="true" />
              </span>
              <h1 className="mt-5 text-[1.75rem] font-bold tracking-tight text-ink">
                Log in to Uniquest
              </h1>
              <p className="mt-1.5 text-sm text-ink-secondary">
                New here?{' '}
                <Link to={paths.register} className="font-semibold text-primary hover:underline">
                  Create a free account
                </Link>
              </p>

              {status === 'unavailable' && (
                <p
                  role="alert"
                  className="mt-6 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning"
                >
                  Sign in isn’t available right now because the database connection hasn’t been
                  configured.
                </p>
              )}

              <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                  >
                    {formError}
                  </p>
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
                  loading={isSubmitting}
                  disabled={status === 'unavailable' || status === 'loading'}
                  className="group"
                >
                  Log in
                  {!isSubmitting && (
                    <ArrowRight
                      className="transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  )}
                </Button>
                {status === 'loading' && (
                  <p className="flex items-center justify-center gap-2 text-xs text-ink-secondary">
                    <Spinner className="size-3.5" label="Checking your session" /> Checking your
                    session…
                  </p>
                )}
              </form>
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
