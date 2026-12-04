import type { ReactNode } from 'react'
import type { MatchCriteria } from '@/features/matching/types'
import type { SectionKey } from '@/features/student/completion'
import { saveAnswers, useSaveProfile } from '@/features/student/queries'
import type { StudentProfile } from '@/features/student/types'
import { AcademicForm, BudgetForm, EnglishForm, GoalsForm } from './ProfileForms'

interface FormProps {
  section: SectionKey
  submitLabel?: string
  actions?: ReactNode
}

/** The form for one group of answers. What saving means is up to the caller. */
export function AnswersForm({
  section,
  answers,
  onSave,
  ...form
}: FormProps & {
  answers: MatchCriteria
  onSave: (changes: Partial<MatchCriteria>) => void | Promise<void>
}) {
  switch (section) {
    case 'goals':
      return (
        <GoalsForm {...form} initial={answers.goals} onSave={async (goals) => onSave({ goals })} />
      )
    case 'academic':
      return (
        <AcademicForm
          {...form}
          initial={answers.academic}
          onSave={async (academic) => onSave({ academic })}
        />
      )
    case 'english':
      return (
        <EnglishForm
          {...form}
          initial={answers.english}
          onSave={async (english) => onSave({ english })}
        />
      )
    case 'budget':
      return (
        <BudgetForm
          {...form}
          initial={answers.budget}
          onSave={async (budget) => onSave({ budget })}
        />
      )
  }
}

/** The form for one part of the profile, wired to the database. */
export function ProfileSectionForm({
  profile,
  onSaved,
  ...form
}: FormProps & { profile: StudentProfile; onSaved?: () => void | Promise<void> }) {
  const save = useSaveProfile(saveAnswers)
  return (
    <AnswersForm
      {...form}
      answers={profile}
      onSave={async (changes) => {
        await save.mutateAsync(changes)
        await onSaved?.()
      }}
    />
  )
}
