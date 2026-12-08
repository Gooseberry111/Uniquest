import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from '@/lib/zod'
import { AuthNotice } from '@/components/auth/AuthNotice'
import { PasswordRules } from '@/components/auth/PasswordRules'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import {
  confirmPassword,
  deleteAccount,
  setNewPassword,
  updateFullName,
} from '@/features/authentication/auth-actions'
import { accountLabel, toAuthError, useAuth } from '@/features/authentication/auth-context'
import { fullNameSchema, newPasswordSchema } from '@/features/authentication/password'
import { exportMyData } from '@/features/student/export'
import { paths } from '@/routes/paths'

function Card({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8"
    >
      <h2 id={`${id}-title`} className="text-xl font-bold tracking-tight text-ink">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-ink-secondary">{description}</p>}
      <div className="mt-6 max-w-md">{children}</div>
    </section>
  )
}

type Result = { tone: 'error' | 'success'; text: string } | null
const failure = (e: unknown): Result => ({
  tone: 'error',
  text: toAuthError(e, 'Something went wrong. Please try again.').message,
})

const nameSchema = z.object({ fullName: fullNameSchema })

function NameForm() {
  const { user } = useAuth()
  const { name, email } = accountLabel(user)
  const [result, setResult] = useState<Result>(null)
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(nameSchema),
    defaultValues: { fullName: name === email ? '' : name },
  })
  const onSubmit = handleSubmit(async ({ fullName }) => {
    try {
      await updateFullName(fullName)
      setResult({ tone: 'success', text: 'Name saved.' })
    } catch (e) {
      setResult(failure(e))
    }
  })
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field label="Full name" error={formState.errors.fullName?.message}>
        <Input autoComplete="name" {...register('fullName')} />
      </Field>
      <Field label="Email" hint="Your email is how you log in. It can’t be changed here yet.">
        <Input value={email} readOnly disabled />
      </Field>
      {result && <AuthNotice tone={result.tone}>{result.text}</AuthNotice>}
      <Button type="submit" className="self-start" loading={formState.isSubmitting}>
        Save name
      </Button>
    </form>
  )
}

const passwordSchema = z.object({
  current: z.string().min(1, 'Enter your current password'),
  next: newPasswordSchema,
})

function PasswordForm() {
  const { user } = useAuth()
  const [result, setResult] = useState<Result>(null)
  const { register, control, handleSubmit, reset, formState } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: '', next: '' },
  })
  const next = useWatch({ control, name: 'next' })
  const onSubmit = handleSubmit(async (values) => {
    try {
      await confirmPassword(user?.email ?? '', values.current)
      await setNewPassword(values.next)
      reset()
      setResult({ tone: 'success', text: 'Password changed.' })
    } catch (e) {
      setResult(failure(e))
    }
  })
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field label="Current password" error={formState.errors.current?.message}>
        <PasswordInput autoComplete="current-password" {...register('current')} />
      </Field>
      <Field label="New password" error={formState.errors.next?.message}>
        <PasswordInput autoComplete="new-password" {...register('next')} />
      </Field>
      <PasswordRules value={next} />
      {result && <AuthNotice tone={result.tone}>{result.text}</AuthNotice>}
      <Button type="submit" className="self-start" loading={formState.isSubmitting}>
        Change password
      </Button>
    </form>
  )
}

function ExportData() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result>(null)
  async function run() {
    setBusy(true)
    setResult(null)
    try {
      await exportMyData(user)
    } catch (e) {
      setResult({ tone: 'error', text: e instanceof Error ? e.message : 'The download failed.' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col items-start gap-4">
      {result && <AuthNotice tone={result.tone}>{result.text}</AuthNotice>}
      <Button variant="outline" loading={busy} onClick={() => void run()}>
        <Download aria-hidden="true" />
        Download my data
      </Button>
    </div>
  )
}

const deleteSchema = z.object({ password: z.string().min(1, 'Enter your password') })

function DeleteAccount() {
  const { user, signOut } = useAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(deleteSchema),
    defaultValues: { password: '' },
  })

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null)
    try {
      await confirmPassword(user?.email ?? '', password)
      await deleteAccount()
      queryClient.clear()
      navigate(paths.home, { replace: true })
      await signOut()
    } catch (e) {
      setError(toAuthError(e, 'Something went wrong. Please try again.').message)
    }
  })

  if (!open)
    return (
      <Button
        variant="outline"
        className="text-danger hover:border-danger/40 hover:bg-danger-soft"
        onClick={() => setOpen(true)}
      >
        Delete my account
      </Button>
    )
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <p className="text-sm text-ink">
        This removes your login, profile, saved items, applications, dates and plans for good. It
        can’t be undone.
      </p>
      <Field label="Your password" error={formState.errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...register('password')} />
      </Field>
      {error && <AuthNotice tone="error">{error}</AuthNotice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="danger" loading={formState.isSubmitting}>
          Delete everything
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Keep my account
        </Button>
      </div>
    </form>
  )
}

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <title>Settings | Uniquest</title>
      <h1 className="text-3xl font-bold tracking-tight text-ink">Settings</h1>
      <Card id="name" title="Your details">
        <NameForm />
      </Card>
      <Card id="password" title="Password">
        <PasswordForm />
      </Card>
      <Card
        id="export"
        title="Your data"
        description="Everything you’ve told us, in one file you can open in any text editor."
      >
        <ExportData />
      </Card>
      <Card
        id="delete"
        title="Delete your account"
        description="Leave Uniquest and remove everything you’ve told us."
      >
        <DeleteAccount />
      </Card>
    </div>
  )
}
