import { ArrowLeft, Lock } from 'lucide-react'
import { AnswersForm } from '@/components/student/ProfileSectionForm'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/authentication/auth-context'
import type { MatchCriteria } from '@/features/matching/types'
import { SECTIONS, type SectionKey } from '@/features/student/completion'
import { cn } from '@/lib/utils'

const QUESTIONS: Record<SectionKey, { title: string; why: string }> = {
  goals: {
    title: 'What do you want to study?',
    why: 'Only the degree is needed. Everything else makes your results more precise.',
  },
  academic: {
    title: 'What have you studied so far?',
    why: 'We compare your qualification and grade with published entry requirements.',
  },
  english: {
    title: 'How’s your English?',
    why: 'Most programmes taught in English ask for a test score.',
  },
  budget: {
    title: 'What can you spend?',
    why: 'We compare tuition and living costs with your budget, in your own currency.',
  },
}

/** One step of the guided questions. Nothing is saved to the student's profile here. */
export function FinderSteps({
  section,
  answers,
  update,
  go,
}: {
  section: SectionKey
  answers: MatchCriteria
  update: (c: MatchCriteria) => void
  go: (to: SectionKey | 'results' | null) => void
}) {
  const { status } = useAuth()
  const index = SECTIONS.findIndex((s) => s.key === section)
  const next = SECTIONS[index + 1]?.key ?? 'results'
  const last = next === 'results'
  const { title, why } = QUESTIONS[section]
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 -ml-3"
          onClick={() => go(SECTIONS[index - 1]?.key ?? null)}
        >
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <p className="text-sm font-semibold text-primary">
          Step {index + 1} of {SECTIONS.length}
        </p>
        <div
          className="mt-3 flex gap-2"
          role="progressbar"
          aria-label="Questions"
          aria-valuemin={1}
          aria-valuemax={SECTIONS.length}
          aria-valuenow={index + 1}
        >
          {SECTIONS.map((s, i) => (
            <span
              key={s.key}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                i <= index ? 'bg-primary' : 'bg-primary/15',
              )}
            />
          ))}
        </div>
        <h1 className="mt-7 text-3xl leading-tight font-bold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-ink-secondary">{why}</p>
      </div>
      <div className="min-w-0 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft sm:p-8">
        <AnswersForm
          key={section}
          section={section}
          answers={answers}
          submitLabel={last ? 'See my matches' : 'Continue'}
          onSave={(changes) => {
            update({ ...answers, ...changes })
            go(next)
          }}
          actions={
            section !== 'goals' && (
              <>
                <Button variant="ghost" onClick={() => go(next)}>
                  {last ? 'Skip and see matches' : 'Skip'}
                </Button>
                {!last && (
                  <Button variant="ghost" onClick={() => go('results')}>
                    Go to my matches
                  </Button>
                )}
              </>
            )
          }
        />
      </div>
      <p className="flex items-start gap-2 text-sm text-ink-secondary">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        {status === 'signed_in'
          ? 'Changes here don’t alter your profile unless you save them to it.'
          : 'Your answers stay in this browser tab and disappear when you close it.'}
      </p>
    </div>
  )
}
