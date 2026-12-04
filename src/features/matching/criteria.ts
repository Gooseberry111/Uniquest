import { describeGrade, QUALIFICATIONS } from '@/features/student/grades'
import { ENGLISH_STATUSES } from '@/features/student/schemas'
import { formatMoney, monthName } from '@/utils/format'
import type { SectionKey } from '@/features/student/completion'
import type { MatchCriteria } from './types'

export const EMPTY_CRITERIA: MatchCriteria = {
  goals: {
    degreeLevelId: null,
    countryIds: [],
    subjectIds: [],
    intakeMonth: null,
    intakeYear: null,
    maxDurationMonths: null,
    institutionType: null,
  },
  academic: null,
  english: { status: null, scores: [] },
  budget: {
    nationality: null,
    currency: null,
    maxTuitionPerYear: null,
    maxTotalPerYear: null,
    scholarshipNeed: null,
  },
}

/** Only the answers, whatever else the object carries. */
export const toCriteria = (p: MatchCriteria): MatchCriteria => ({
  goals: p.goals,
  academic: p.academic,
  english: p.english,
  budget: p.budget,
})

const sorted = (c: MatchCriteria): MatchCriteria => ({
  ...toCriteria(c),
  goals: {
    ...c.goals,
    countryIds: [...c.goals.countryIds].sort(),
    subjectIds: [...c.goals.subjectIds].sort(),
  },
  english: {
    ...c.english,
    scores: [...c.english.scores].sort((a, b) => a.test.localeCompare(b.test)),
  },
})

/** JSON with keys in a fixed order, so equal answers compare equal. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  )
export const sameCriteria = (a: MatchCriteria, b: MatchCriteria) =>
  stable(sorted(a)) === stable(sorted(b))

// Describing answers ------------------------------------------------------------------------

export interface References {
  levels: readonly { id: string; code: string; name: string }[]
  subjects: readonly { id: string; slug: string; name: string; parentId: string | null }[]
  countries: readonly { id: string; slug: string; name: string; region: string }[]
}

const few = (names: string[], noun: string) =>
  names.length <= 2 ? names.join(' and ') : `${names.length} ${noun}`

/** Short labels for the answers given, each with the section where it can be changed. */
export function describeCriteria(
  c: MatchCriteria,
  refs: References,
): { section: SectionKey; text: string }[] {
  const { goals, academic, english, budget } = c
  const names = (ids: readonly string[], list: readonly { id: string; name: string }[]) =>
    list.filter((x) => ids.includes(x.id)).map((x) => x.name)
  const out: { section: SectionKey; text: string }[] = []
  const add = (section: SectionKey, text: string | null | undefined | false) => {
    if (text) out.push({ section, text })
  }
  add('goals', refs.levels.find((l) => l.id === goals.degreeLevelId)?.name)
  add('goals', few(names(goals.subjectIds, refs.subjects), 'subjects'))
  add('goals', few(names(goals.countryIds, refs.countries), 'countries'))
  add(
    'goals',
    [goals.intakeMonth && monthName(goals.intakeMonth), goals.intakeYear].filter(Boolean).join(' '),
  )
  add(
    'goals',
    goals.institutionType && `${goals.institutionType === 'public' ? 'Public' : 'Private'} only`,
  )
  add(
    'academic',
    academic && (describeGrade(academic) ?? QUALIFICATIONS[academic.qualificationLevel]),
  )
  add(
    'english',
    english.status === 'taken'
      ? `${english.scores.length} English test ${english.scores.length === 1 ? 'score' : 'scores'}`
      : english.status && ENGLISH_STATUSES[english.status],
  )
  if (budget.currency && budget.maxTuitionPerYear !== null)
    add('budget', `Tuition up to ${formatMoney(budget.maxTuitionPerYear, budget.currency)} a year`)
  if (budget.currency && budget.maxTotalPerYear !== null)
    add('budget', `${formatMoney(budget.maxTotalPerYear, budget.currency)} a year in total`)
  add('budget', budget.scholarshipNeed === 'required' && 'Needs a scholarship')
  return out
}

export function titleFor(c: MatchCriteria, refs: References): string {
  return (
    describeCriteria(c, refs)
      .filter((x) => x.section === 'goals')
      .slice(0, 3)
      .map((x) => x.text)
      .join(', ') || 'My search'
  )
}
