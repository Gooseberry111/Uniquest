import { ArrowRight, ListChecks, MessageSquareText } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Breadcrumbs, DetailHeader } from '@/components/detail/DetailLayout'
import { Container } from '@/components/layout/Container'
import { AssistantChat } from '@/components/matching/AssistantChat'
import { FinderResults } from '@/components/matching/FinderResults'
import { FinderSteps } from '@/components/matching/FinderSteps'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/features/authentication/auth-context'
import { useMatchingSettings } from '@/features/matching/queries'
import type { MatchCriteria } from '@/features/matching/types'
import { useAnswers } from '@/features/matching/use-answers'
import { SECTIONS, type SectionKey } from '@/features/student/completion'
import { finderLogin, finderUrl, paths } from '@/routes/paths'

function Intro({ answers }: { answers: MatchCriteria }) {
  const { status } = useAuth()
  const { data: settings } = useMatchingSettings()
  const answered = answers.goals.degreeLevelId !== null
  const onPurple = 'bg-none bg-white text-primary-deep shadow-none hover:bg-lavender'
  return (
    <>
      <DetailHeader>
        <Breadcrumbs items={[{ label: 'Home', to: paths.home }, { label: 'Find my university' }]} />
        <h1 className="mt-6 max-w-3xl text-4xl leading-[1.08] font-bold tracking-tight text-ink sm:text-5xl">
          Find the universities that fit you
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-secondary">
          Tell us about your studies, plans and budget. We compare them with checked programme
          records and show the reasons behind every result.
        </p>
      </DetailHeader>
      <Container className="grid grid-cols-1 gap-5 pb-16 lg:grid-cols-2">
        <section className="flex flex-col rounded-[1.5rem] bg-primary-deep p-6 text-white shadow-lift sm:p-8">
          <ListChecks className="size-7" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="mt-5 text-xl font-bold tracking-tight">Answer a few questions</h2>
          <p className="mt-2 mb-6 leading-relaxed text-white/80">
            Four short steps. Only the degree you want is needed, and you can skip the rest.
            {status !== 'signed_in' && ' No account needed.'}
          </p>
          <div className="mt-auto flex flex-wrap gap-3">
            <Button asChild className={onPurple}>
              <Link to={finderUrl(answered ? 'results' : 'goals')}>
                {answered ? 'See my matches' : 'Start'}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            {answered && (
              <Button
                asChild
                variant="ghost"
                className="text-white hover:bg-white/10 hover:text-white"
              >
                <Link to={finderUrl('goals')}>Check my answers</Link>
              </Button>
            )}
          </div>
        </section>
        {settings?.assistantEnabled && (
          <section className="flex flex-col rounded-[1.5rem] border border-line bg-white p-6 shadow-soft sm:p-8">
            <MessageSquareText
              className="size-7 text-primary"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="mt-5 text-xl font-bold tracking-tight text-ink">
              Describe it in your own words
            </h2>
            <p className="mt-2 mb-6 leading-relaxed text-ink-secondary">
              Write what you’re looking for, and the assistant turns it into a search. It also
              handles questions about scholarships, costs and universities.
            </p>
            <Button asChild variant="secondary" className="mt-auto self-start">
              <Link to={status === 'signed_in' ? finderUrl('chat') : finderLogin('chat')}>
                {status === 'signed_in' ? 'Open the assistant' : 'Log in to use the assistant'}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </section>
        )}
      </Container>
    </>
  )
}

/** Lavender backdrop that runs up behind the floating header. */
const Backdrop = ({ children }: { children: ReactNode }) => (
  <div className="-mt-(--header-space) flex-1 bg-hero-gradient pt-(--header-space)">
    <div className="px-4 pt-6 pb-16 sm:px-6 sm:pt-10">{children}</div>
  </div>
)

const isSection = (v: string | null): v is SectionKey => SECTIONS.some((s) => s.key === v)

function Finder() {
  const { status } = useAuth()
  const settings = useMatchingSettings()
  const [params, setParams] = useSearchParams()
  const { ready, answers, changed, update, reset } = useAnswers()
  const view = params.get('view')

  if (!ready || (view === 'chat' && settings.isPending))
    return (
      <Container className="max-w-3xl py-12">
        <Skeleton className="h-96 rounded-[1.5rem]" />
      </Container>
    )
  if (isSection(view))
    return (
      <Backdrop>
        <FinderSteps
          section={view}
          answers={answers}
          update={update}
          go={(to) => setParams(to ? { view: to } : {})}
        />
      </Backdrop>
    )
  if (view === 'results')
    return answers.goals.degreeLevelId ? (
      <FinderResults criteria={answers} changed={changed} onReset={reset} />
    ) : (
      <Navigate to={finderUrl('goals')} replace />
    )
  if (view === 'chat') {
    if (status !== 'signed_in') return <Navigate to={finderLogin('chat')} replace />
    if (!settings.data?.assistantEnabled) return <Navigate to={paths.findMyUniversity} replace />
    return (
      <Backdrop>
        <div className="mx-auto max-w-4xl">
          <Breadcrumbs
            items={[
              { label: 'Find my university', to: paths.findMyUniversity },
              { label: 'Assistant' },
            ]}
          />
          <h1 className="mt-5 mb-8 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Describe what you’re looking for
          </h1>
          <AssistantChat
            answers={answers}
            onOpenMatches={(criteria) => {
              update(criteria)
              setParams({ view: 'results' })
            }}
          />
        </div>
      </Backdrop>
    )
  }
  return <Intro answers={answers} />
}

/** Guided questions or a chat, then matches with their reasons. Works without an account. */
export default function FindMyUniversityPage() {
  return (
    <>
      <title>Find my university | Uniquest</title>
      <Finder />
    </>
  )
}
