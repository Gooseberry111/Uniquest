import type { User } from '@supabase/supabase-js'
import { listCountries, listDegreeLevels, listSubjects } from '@/services/catalog'
import { listComparisons, listPlans } from '@/services/finances'
import { listSavedSearches } from '@/services/matching'
import { getStudentProfile } from '@/services/student'
import {
  getPreferences,
  listApplications,
  listNotifications,
  listOwnDates,
  listSaved,
} from '@/services/workspace'

/** Download everything stored about the signed-in person, with names instead of ids. */
export async function exportMyData(user: User | null): Promise<void> {
  const [
    profile,
    countries,
    subjects,
    levels,
    savedSearches,
    plans,
    comparisons,
    saved,
    applications,
    dates,
    notifications,
    notificationPreferences,
  ] = await Promise.all([
    getStudentProfile(),
    listCountries(),
    listSubjects(),
    listDegreeLevels(),
    listSavedSearches(),
    listPlans(),
    listComparisons(),
    listSaved(),
    listApplications(),
    listOwnDates(),
    listNotifications(),
    getPreferences(),
  ])
  const names = (ids: string[], list: { id: string; name: string }[]) =>
    ids.map((id) => list.find((x) => x.id === id)?.name ?? id)
  const { degreeLevelId, countryIds, subjectIds, ...goals } = profile.goals
  const data = {
    exportedAt: new Date().toISOString(),
    account: {
      id: user?.id,
      email: user?.email,
      fullName: user?.user_metadata?.full_name ?? null,
      createdAt: user?.created_at,
    },
    goals: {
      degreeLevel: names(degreeLevelId ? [degreeLevelId] : [], levels)[0] ?? null,
      countries: names(countryIds, countries),
      subjects: names(subjectIds, subjects),
      ...goals,
    },
    academic: profile.academic,
    english: profile.english,
    budget: profile.budget,
    savedSearches,
    financialPlans: plans,
    comparisons,
    saved,
    applications,
    dates,
    notifications,
    notificationPreferences,
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'uniquest-my-data.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
