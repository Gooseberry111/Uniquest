import { ArrowRight, CheckCircle2, Circle, CircleDashed, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { MatchCard } from '@/components/matching/MatchCard'
import { CompletionRing } from '@/components/student/CompletionRing'
import {
  ApplicationProgress,
  Journey,
  QuickActions,
  RecentlySaved,
  UpcomingDates,
} from '@/components/workspace/Overview'
import { Button } from '@/components/ui/button'
import { accountLabel, hasRole, useAuth } from '@/features/authentication/auth-context'
import { useCountries, useDegreeLevels, useSubjects } from '@/features/discovery/queries'
import { useMatches } from '@/features/matching/queries'
import { profileCompletion, SECTIONS } from '@/features/student/completion'
import type { StudentProfile } from '@/features/student/types'
import { paths } from '@/routes/paths'
import { ProfileState } from './ProfileState'

const STATE = {
  complete: { icon: CheckCircle2, label: 'Complete', className: 'text-success' },
  partial: { icon: CircleDashed, label: 'Partly done', className: 'text-warning' },
  empty: { icon: Circle, label: 'Not started', className: 'text-ink-muted' },
} as const

function Completion({ profile }: { profile: StudentProfile }) {
  const { percent, sections, next } = profileCompletion(profile)
  const started = percent > 0
  return (
    <section
      aria-labelledby="completion-title"
      className="rounded-[1.5rem] border border-line bg-white p-6 shadow-soft sm:p-8"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-5">
        <CompletionRing percent={percent} />
        <div className="min-w-0 flex-1 basis-40 sm:basis-64">
          <h2 id="completion-title" className="text-xl font-bold tracking-tight text-ink">
            {next ? 'Finish your profile' : 'Your profile is complete'}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {next
              ? 'The more you tell us, the better we can judge what fits. You can skip any part.'
              : 'Keep it up to date as your grades, scores or plans change.'}
          </p>
        </div>
        <Button asChild variant={next ? 'primary' : 'outline'}>
          <Link
            to={
              !next
                ? paths.dashboardProfile
                : started
                  ? `${paths.dashboardProfile}#${next}`
                  : paths.welcome
            }
          >
            {!next ? 'Review profile' : started ? 'Continue' : 'Start'}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => {
          const { icon: Icon, label, className } = STATE[sections[s.key]]
          return (
            <li key={s.key}>
              <Link
                to={`${paths.dashboardProfile}#${s.key}`}
                className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:border-primary/30 hover:bg-lavender-soft"
              >
                <Icon className={`size-5 shrink-0 ${className}`} aria-hidden="true" />
                <span className="flex-1 text-sm font-semibold text-ink">{s.title}</span>
                <span className="text-xs text-ink-secondary">{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Searches built from the student's own goals. */
function GoalSearches({ profile }: { profile: StudentProfile }) {
  const { data: levels } = useDegreeLevels()
  const { data: subjects } = useSubjects()
  const { data: countries } = useCountries()
  const { degreeLevelId, subjectIds, countryIds } = profile.goals
  const level = levels?.find((l) => l.id === degreeLevelId)
  if (!level || !subjects || !countries) return null

  const where = countries.filter((c) => countryIds.includes(c.id))
  const what = subjects.filter((s) => subjectIds.includes(s.id))
  const query = (withSubjects: boolean) => {
    const p = new URLSearchParams([['level', level.code]])
    if (withSubjects) for (const s of what) p.append('subject', s.slug)
    for (const c of where) p.append('country', c.slug)
    return p.toString()
  }
  const placeText =
    where.length === 0
      ? 'anywhere'
      : where.length <= 2
        ? `in ${where.map((c) => c.name).join(' and ')}`
        : `in your ${where.length} countries`
  const subjectText =
    what.length === 0
      ? ''
      : what.length <= 2
        ? `${what.map((s) => s.name).join(' and ')}, `
        : `${what.length} subjects, `

  const links = [
    {
      title: `${level.name} programmes`,
      detail: `${subjectText}${placeText}`,
      to: `${paths.programmes}?${query(true)}`,
    },
    {
      title: 'Universities',
      detail: `Offering ${level.name} degrees ${placeText}`,
      to: `${paths.universities}?${query(false)}`,
    },
    {
      title: 'Scholarships',
      detail: `For ${level.name} students ${placeText}`,
      to: `${paths.scholarships}?${query(false)}&open=1${
        profile.budget.nationality ? `&nationality=${profile.budget.nationality}` : ''
      }`,
    },
  ]

  return (
    <section aria-labelledby="searches-title">
      <h2 id="searches-title" className="text-lg font-bold tracking-tight text-ink">
        Searches from your goals
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {links.map((l) => (
          <li key={l.title}>
            <Link
              to={l.to}
              className="group flex h-full flex-col rounded-[1.25rem] border border-line bg-white p-5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/25 hover:shadow-lift"
            >
              <span className="flex items-center justify-between gap-3 font-semibold text-ink">
                {l.title}
                <ArrowRight
                  className="size-4 text-primary transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1 text-sm text-ink-secondary">{l.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The best matches for the saved profile. Stays away until there is something to show. */
function TopMatches({ profile }: { profile: StudentProfile }) {
  const { data } = useMatches(profile)
  if (!data?.results.length) return null
  return (
    <section aria-labelledby="matches-title">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="matches-title" className="text-lg font-bold tracking-tight text-ink">
          Recommended for you
        </h2>
        <Link
          to={paths.dashboardMatches}
          className="text-sm font-semibold text-primary hover:underline"
        >
          See all {data.results.length}
        </Link>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.results.slice(0, 2).map((r) => (
          <li key={r.candidate.id}>
            <MatchCard result={r} compact />
          </li>
        ))}
      </ul>
    </section>
  )
}

const complete = (profile: StudentProfile) => profileCompletion(profile).next === null

export default function DashboardPage() {
  const { user, roles } = useAuth()
  const { name } = accountLabel(user)
  const firstName = name.includes('@') ? '' : name.split(/\s+/)[0]
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <title>Dashboard | Uniquest</title>
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        {firstName ? `Hello, ${firstName}` : 'Hello'}
      </h1>
      <ProfileState>
        {(profile) => (
          <>
            {!complete(profile) && <Completion profile={profile} />}
            <Journey profileStarted={profile.goals.degreeLevelId !== null} />
            <QuickActions />
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <ApplicationProgress />
              <UpcomingDates />
            </div>
            <TopMatches profile={profile} />
            <RecentlySaved />
            <GoalSearches profile={profile} />
            {/* Nothing left to do there, so it makes room. */}
            {complete(profile) && <Completion profile={profile} />}
          </>
        )}
      </ProfileState>
      {hasRole(roles, 'editor') && (
        <Link
          to={paths.admin}
          className="flex items-center gap-3 self-start rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink shadow-soft hover:border-primary/30 hover:text-primary"
        >
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
          Go to the admin area
        </Link>
      )}
    </div>
  )
}
