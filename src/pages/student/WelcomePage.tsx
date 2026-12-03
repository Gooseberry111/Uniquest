import { ArrowLeft, Lock } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { Logo } from '@/components/brand/Logo'
import { RestoreScroll } from '@/components/layout/RestoreScroll'
import { ProfileSectionForm } from '@/components/student/ProfileSectionForm'
import { Button } from '@/components/ui/button'
import { accountLabel, useAuth } from '@/features/authentication/auth-context'
import { SECTIONS } from '@/features/student/completion'
import { useSaveProfile } from '@/features/student/queries'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { completeOnboarding } from '@/services/student'
import { ProfileState } from './ProfileState'

const TITLES = [
  'What do you want to study?',
  'What have you studied so far?',
  'How’s your English?',
  'What can you spend?',
] as const

function Steps() {
  const { user } = useAuth()
  const { name } = accountLabel(user)
  const firstName = name.includes('@') ? '' : name.split(/\s+/)[0]
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const finish = useSaveProfile<void>((_, userId) => completeOnboarding(userId))
  const [leaving, setLeaving] = useState(false)

  const wanted = Number(params.get('step'))
  const step = Number.isInteger(wanted) && wanted >= 1 && wanted <= SECTIONS.length ? wanted : 1
  const section = SECTIONS[step - 1]!
  const last = step === SECTIONS.length
  const go = (n: number) => setParams(n === 1 ? {} : { step: String(n) })

  async function next() {
    if (!last) return go(step + 1)
    setLeaving(true)
    // Only remembers that setup was seen; failing must not trap anyone here.
    await finish.mutateAsync().catch(() => undefined)
    navigate(paths.dashboard)
  }

  return (
    <>
      <div>
        {step > 1 && (
          <Button variant="ghost" size="sm" className="mb-3 -ml-3" onClick={() => go(step - 1)}>
            <ArrowLeft aria-hidden="true" />
            Back
          </Button>
        )}
        <p className="text-sm font-semibold text-primary">
          {step === 1 && firstName ? `Welcome, ${firstName}. ` : ''}Step {step} of {SECTIONS.length}
        </p>
        <div
          className="mt-3 flex gap-2"
          role="progressbar"
          aria-label="Profile setup"
          aria-valuemin={1}
          aria-valuemax={SECTIONS.length}
          aria-valuenow={step}
        >
          {SECTIONS.map((s, i) => (
            <span
              key={s.key}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                i < step ? 'bg-primary' : 'bg-primary/15',
              )}
            />
          ))}
        </div>
        <h1 className="mt-7 text-3xl leading-tight font-bold tracking-tight text-ink sm:text-4xl">
          {TITLES[step - 1]}
        </h1>
        <p className="mt-2 text-ink-secondary">{section.why}</p>
      </div>
      <div className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8">
        <ProfileState>
          {(profile) => (
            <ProfileSectionForm
              key={section.key}
              section={section.key}
              profile={profile}
              submitLabel={last ? 'Save and finish' : 'Save and continue'}
              onSaved={next}
              actions={
                <Button variant="ghost" disabled={leaving} onClick={() => void next()}>
                  {last ? 'Skip and finish' : 'Skip for now'}
                </Button>
              }
            />
          )}
        </ProfileState>
      </div>
      <p className="flex items-start gap-2 text-sm text-ink-secondary">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        Only you can see your answers. You can change or delete them at any time.
      </p>
    </>
  )
}

/** First-time profile setup. Every step can be skipped and changed later. */
export default function WelcomePage() {
  return (
    <RequireAuth>
      <div className="min-h-dvh bg-hero-gradient">
        <title>Set up your profile | Uniquest</title>
        <header className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <Link to={paths.home} aria-label="Uniquest home">
            <Logo size={32} />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to={paths.dashboard}>Finish later</Link>
          </Button>
        </header>
        <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-4 pb-16 sm:px-6">
          <Steps />
        </main>
        <RestoreScroll />
      </div>
    </RequireAuth>
  )
}
