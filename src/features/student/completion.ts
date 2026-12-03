import type { StudentProfile } from './types'

export type SectionKey = 'goals' | 'academic' | 'english' | 'budget'

export const SECTIONS: readonly { key: SectionKey; title: string; why: string }[] = [
  {
    key: 'goals',
    title: 'Study goals',
    why: 'What you want to study, and where. We turn this into ready-made searches.',
  },
  {
    key: 'academic',
    title: 'Academic background',
    why: 'Universities set their entry requirements by qualification and grade.',
  },
  {
    key: 'english',
    title: 'English',
    why: 'Most programmes taught in English ask for proof of your level.',
  },
  {
    key: 'budget',
    title: 'Budget and funding',
    why: 'What you can afford, and where you would need a scholarship.',
  },
]

/** Which answers are filled in, per section. Optional extras do not count. */
function answers(p: StudentProfile): Record<SectionKey, boolean[]> {
  return {
    goals: [
      p.goals.degreeLevelId !== null,
      p.goals.subjectIds.length > 0,
      p.goals.countryIds.length > 0,
      p.goals.intakeYear !== null,
    ],
    academic: [
      p.academic !== null,
      p.academic?.gradingScale != null &&
        (p.academic.gradeValue !== null || p.academic.gradeText !== null),
      p.academic?.graduationYear != null,
    ],
    english: [p.english.status !== null],
    budget: [
      p.budget.nationality !== null,
      p.budget.maxTuitionPerYear !== null || p.budget.maxTotalPerYear !== null,
      p.budget.scholarshipNeed !== null,
    ],
  }
}

export interface Completion {
  percent: number
  sections: Record<SectionKey, 'empty' | 'partial' | 'complete'>
  /** First section that still has gaps. */
  next: SectionKey | null
}

export function profileCompletion(profile: StudentProfile): Completion {
  const byKey = answers(profile)
  const all = Object.values(byKey).flat()
  const sections = Object.fromEntries(
    Object.entries(byKey).map(([key, list]) => [
      key,
      list.every(Boolean) ? 'complete' : list.some(Boolean) ? 'partial' : 'empty',
    ]),
  ) as Completion['sections']
  return {
    percent: Math.round((all.filter(Boolean).length / all.length) * 100),
    sections,
    next: SECTIONS.find((s) => sections[s.key] !== 'complete')?.key ?? null,
  }
}
