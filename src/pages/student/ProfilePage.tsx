import { Lock } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { CompletionRing } from '@/components/student/CompletionRing'
import { ProfileSectionForm } from '@/components/student/ProfileSectionForm'
import { profileCompletion, SECTIONS } from '@/features/student/completion'
import type { StudentProfile } from '@/features/student/types'
import { ProfileState } from './ProfileState'

function Sections({ profile }: { profile: StudentProfile }) {
  const { hash } = useLocation()
  const { percent } = profileCompletion(profile)

  // The sections only exist once the profile has loaded, so the browser cannot
  // jump to the one in the address by itself.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <>
      <header className="flex flex-wrap items-center gap-5">
        <CompletionRing percent={percent} size={72} />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-3xl font-bold tracking-tight text-ink">Your profile</h1>
          <p className="mt-1 flex items-start gap-2 text-sm text-ink-secondary">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Only you can see this in Uniquest. Our editors and admins can’t open it.
          </p>
        </div>
      </header>
      {SECTIONS.map((s) => (
        <section
          key={s.key}
          id={s.key}
          aria-labelledby={`${s.key}-title`}
          className="min-w-0 scroll-mt-24 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8 lg:scroll-mt-8"
        >
          <h2 id={`${s.key}-title`} className="text-xl font-bold tracking-tight text-ink">
            {s.title}
          </h2>
          <p className="mt-1 mb-6 text-sm text-ink-secondary">{s.why}</p>
          <ProfileSectionForm section={s.key} profile={profile} />
        </section>
      ))}
    </>
  )
}

export default function ProfilePage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <title>Your profile | Uniquest</title>
      <ProfileState>{(profile) => <Sections profile={profile} />}</ProfileState>
    </div>
  )
}
