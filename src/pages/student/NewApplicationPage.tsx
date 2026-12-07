import { ArrowLeft } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AddToComparison } from '@/components/comparison/AddToComparison'
import { ScheduleFields } from '@/components/workspace/ScheduleFields'
import { Button } from '@/components/ui/button'
import { ErrorState, Skeleton } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useProgramme } from '@/features/discovery/queries'
import { feeCategory } from '@/features/matching/finance'
import { useStudentProfile } from '@/features/student/queries'
import { useApplications, useCreateApplication, useSaved } from '@/features/workspace/queries'
import { suggestSchedule } from '@/features/workspace/schedule'
import { newApplicationUrl, paths } from '@/routes/paths'
import type { ProgrammeDetail, StudentCategory } from '@/types/catalog'

const card = 'rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-7'

function Submit({
  busy,
  error,
  children,
}: {
  busy: boolean
  error?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={busy}>
          Start tracking
        </Button>
        {children}
      </div>
    </div>
  )
}

function useCreate() {
  const create = useCreateApplication()
  const navigate = useNavigate()
  return {
    ...create,
    start: (v: Parameters<typeof create.mutate>[0]) =>
      create.mutate(v, {
        onSuccess: (id) => void navigate(paths.dashboardApplication(id), { replace: true }),
      }),
  }
}

/** A programme from the catalogue: the dates on record are filled in. */
function FromRecord({
  programme: p,
  category,
}: {
  programme: ProgrammeDetail
  category: StudentCategory
}) {
  const { start, isPending, error } = useCreate()
  const { data: applications } = useApplications()
  const [schedule, setSchedule] = useState(() => suggestSchedule(p.intakes, category))
  const existing = applications?.find((a) => a.programmeId === p.id)
  return (
    <form
      noValidate
      className={`${card} flex flex-col gap-6`}
      onSubmit={(e) => {
        e.preventDefault()
        start({
          programmeId: p.id,
          title: p.title,
          university: p.university.name,
          link: null,
          ...schedule,
        })
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight break-words text-ink">{p.title}</h2>
          <p className="mt-1 text-ink-secondary">
            {p.university.name}, {p.university.country.name}
          </p>
        </div>
        <Button asChild size="sm" variant="ghost">
          <Link to={newApplicationUrl()} replace>
            Choose another
          </Link>
        </Button>
      </div>
      {existing && (
        <p className="rounded-xl bg-info-soft px-4 py-3 text-sm text-info">
          You already track this programme.{' '}
          <Link to={paths.dashboardApplication(existing.id)} className="font-semibold underline">
            Open it
          </Link>
          , or add it again for another intake.
        </p>
      )}
      <ScheduleFields intakes={p.intakes} value={schedule} onChange={setSchedule} />
      <Submit busy={isPending} error={error?.message} />
    </form>
  )
}

function Chosen({ slug }: { slug: string }) {
  const { data: p, error, isPending, refetch } = useProgramme(slug)
  const profile = useStudentProfile()
  if (isPending || profile.isPending) return <Skeleton className="h-80 rounded-[1.5rem]" />
  if (error)
    return (
      <ErrorState
        title="We couldn’t load this programme"
        description={error.message}
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    )
  if (!p)
    return (
      <ErrorState
        title="This programme isn’t published"
        description="You can still choose another one, or enter it yourself."
        action={
          <Button asChild>
            <Link to={newApplicationUrl()} replace>
              Choose a programme
            </Link>
          </Button>
        }
      />
    )
  return (
    <FromRecord
      programme={p}
      category={feeCategory(profile.data?.budget.nationality ?? null, p.university.country.iso2)}
    />
  )
}

/** A programme that is not on Uniquest. */
function TypedIn({ onCancel }: { onCancel: () => void }) {
  const { start, isPending, error } = useCreate()
  const [v, setV] = useState({ title: '', university: '', link: '' })
  const [tried, setTried] = useState(false)
  const [schedule, setSchedule] = useState(() => suggestSchedule([], 'international'))
  const link = v.link.trim()
  const address = link && !/^https?:\/\//i.test(link) ? `https://${link}` : link
  const validLink = !link || (URL.canParse(address) && new URL(address).hostname.includes('.'))
  const problems = {
    title: v.title.trim() ? undefined : 'Enter the programme',
    university: v.university.trim() ? undefined : 'Enter the university',
    link: validLink ? undefined : 'Enter a web address, such as www.example.edu',
  }
  const show = (key: keyof typeof problems) => (tried ? problems[key] : undefined)
  return (
    <form
      noValidate
      className={`${card} flex flex-col gap-6`}
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (Object.values(problems).some(Boolean)) return
        start({
          programmeId: null,
          title: v.title.trim(),
          university: v.university.trim(),
          link: address || null,
          ...schedule,
        })
      }}
    >
      <h2 className="text-xl font-bold tracking-tight text-ink">Enter it yourself</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Programme" error={show('title')}>
          <Input
            maxLength={300}
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
          />
        </Field>
        <Field label="University" error={show('university')}>
          <Input
            maxLength={300}
            value={v.university}
            onChange={(e) => setV({ ...v, university: e.target.value })}
          />
        </Field>
        <Field label="Official page" optional error={show('link')} className="sm:col-span-2">
          <Input
            type="url"
            maxLength={490}
            value={v.link}
            onChange={(e) => setV({ ...v, link: e.target.value })}
          />
        </Field>
      </div>
      <ScheduleFields intakes={[]} value={schedule} onChange={setSchedule} />
      <Submit busy={isPending} error={error?.message}>
        <Button variant="ghost" onClick={onCancel}>
          Back
        </Button>
      </Submit>
    </form>
  )
}

function Choose() {
  const navigate = useNavigate()
  const { data: saved } = useSaved()
  const [typing, setTyping] = useState(false)
  const choose = (slug: string) => void navigate(newApplicationUrl(slug), { replace: true })
  const programmes = saved?.programmes.flatMap((i) => i.record ?? []) ?? []
  if (typing) return <TypedIn onCancel={() => setTyping(false)} />
  return (
    <>
      {programmes.length > 0 && (
        <section aria-labelledby="from-saved" className={card}>
          <h2 id="from-saved" className="text-lg font-bold tracking-tight text-ink">
            From your saved programmes
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {programmes.map((p) => (
              <li key={p.slug}>
                <button
                  type="button"
                  onClick={() => choose(p.slug)}
                  className="h-full w-full rounded-xl border border-line px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-lavender-soft"
                >
                  <span className="block text-sm font-semibold text-ink">{p.name}</span>
                  <span className="block text-xs text-ink-secondary">{p.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AddToComparison
        kind="programmes"
        title={programmes.length ? 'Or find another programme' : 'Find the programme'}
        picked={programmes.map((p) => p.slug)}
        onAdd={(p) => choose(p.slug)}
      />
      <p className="text-sm text-ink-secondary">
        Not on Uniquest?{' '}
        <button
          type="button"
          onClick={() => setTyping(true)}
          className="font-semibold text-primary hover:underline"
        >
          Enter it yourself
        </button>
      </p>
    </>
  )
}

export default function NewApplicationPage() {
  const [params] = useSearchParams()
  const slug = params.get('programme')
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <title>Add an application | Uniquest</title>
      <header className="flex flex-col items-start">
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-3">
          <Link to={paths.dashboardApplications}>
            <ArrowLeft aria-hidden="true" />
            Applications
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Add an application</h1>
      </header>
      {slug ? <Chosen key={slug} slug={slug} /> : <Choose />}
    </div>
  )
}
