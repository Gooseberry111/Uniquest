import type { ReactNode } from 'react'
import type { SectionKey } from '@/features/student/completion'
import { useSaveProfile } from '@/features/student/queries'
import type { StudentProfile } from '@/features/student/types'
import { saveAcademic, saveBudget, saveEnglish, saveGoals } from '@/services/student'
import { AcademicForm, BudgetForm, EnglishForm, GoalsForm } from './ProfileForms'

export interface ProfileSectionFormProps {
  section: SectionKey
  profile: StudentProfile
  submitLabel?: string
  actions?: ReactNode
  onSaved?: () => void | Promise<void>
}

/** The form for one part of the profile, wired to the database. */
export function ProfileSectionForm({
  section,
  profile,
  onSaved,
  ...form
}: ProfileSectionFormProps) {
  const goals = useSaveProfile(saveGoals)
  const academic = useSaveProfile(saveAcademic)
  const english = useSaveProfile(saveEnglish)
  const budget = useSaveProfile(saveBudget)
  const then =
    <T,>(save: { mutateAsync: (v: T) => Promise<unknown> }) =>
    async (values: T) => {
      await save.mutateAsync(values)
      await onSaved?.()
    }

  switch (section) {
    case 'goals':
      return <GoalsForm {...form} initial={profile.goals} onSave={then(goals)} />
    case 'academic':
      return <AcademicForm {...form} initial={profile.academic} onSave={then(academic)} />
    case 'english':
      return <EnglishForm {...form} initial={profile.english} onSave={then(english)} />
    case 'budget':
      return <BudgetForm {...form} initial={profile.budget} onSave={then(budget)} />
  }
}
