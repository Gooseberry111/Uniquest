import { LANGUAGE_TEST_LABEL } from '@/constants/catalog'
import { describeGrade, describeMinimum, UK_CLASSES } from '@/features/student/grades'
import type {
  AcademicRecord,
  GradingScale,
  QualificationLevel,
  StudentEnglish,
} from '@/features/student/types'
import type { LanguageTest } from '@/types/catalog'
import type {
  Candidate,
  CandidateLanguage,
  CandidateRequirement,
  Eligibility,
  EligibilityCheck,
  MatchCriteria,
} from './types'

/**
 * Does the student meet the requirements on record? Plain rules over published
 * requirements. Grades are compared only within one grading system and never
 * converted: where a university has not published a minimum in the student's
 * system, the answer is "we can't tell", not a guess.
 */

const LEVEL_ORDER: readonly QualificationLevel[] = ['secondary', 'diploma', 'bachelor', 'master']
const LEVEL_NAME: Record<QualificationLevel, string> = {
  secondary: 'secondary school',
  diploma: 'a diploma or foundation',
  bachelor: 'a bachelor’s degree',
  master: 'a master’s degree',
  other: 'another qualification',
}
/** Best first. */
const CLASS_ORDER = Object.keys(UK_CLASSES)

/** How far below a minimum still counts as "just below". */
const NEAR_GRADE: Partial<Record<GradingScale, number>> = {
  gpa_4: 0.3,
  gpa_5: 0.4,
  cgpa_10: 0.7,
  percentage: 5,
  uk_honours: 1,
  german: 0.3,
  french_20: 1,
  ib_45: 2,
}
const NEAR_SCORE: Record<LanguageTest, number> = {
  ielts: 0.5,
  toefl_ibt: 10,
  pte_academic: 7,
  cambridge_c1_advanced: 8,
  duolingo: 10,
  other: 0,
}

const list = (items: readonly string[], joiner: string) =>
  items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} ${joiner} ${items[items.length - 1]}`

// Qualification ---------------------------------------------------------------------------

function checkQualification(
  rows: readonly CandidateRequirement[],
  academic: AcademicRecord | null,
): EligibilityCheck | null {
  const levels = rows.flatMap((r) => (r.level ? [LEVEL_ORDER.indexOf(r.level)] : []))
  if (!levels.length) return null
  const needed = LEVEL_ORDER[Math.min(...levels)]!
  const base = { key: 'qualification', label: 'Qualification' } as const
  const asks = `Asks for ${LEVEL_NAME[needed]}`
  if (!academic) return { ...base, outcome: 'unknown', text: `${asks}. Add your qualification.` }
  if (academic.qualificationLevel === 'other')
    return {
      ...base,
      outcome: 'unknown',
      text: `${asks}. Ask the university whether your qualification counts.`,
    }
  return LEVEL_ORDER.indexOf(academic.qualificationLevel) >= LEVEL_ORDER.indexOf(needed)
    ? { ...base, outcome: 'pass', text: `${asks}, and you have that or higher.` }
    : {
        ...base,
        outcome: 'fail',
        text: `${asks}. You told us you have ${LEVEL_NAME[academic.qualificationLevel]}.`,
      }
}

// Grade --------------------------------------------------------------------------------------

/** Positive when the student is above the minimum, in the scale's own units. */
function margin(scale: GradingScale, academic: AcademicRecord, r: CandidateRequirement): number {
  if (scale === 'uk_honours')
    return CLASS_ORDER.indexOf(r.minClass!) - CLASS_ORDER.indexOf(academic.gradeText!)
  const diff = academic.gradeValue! - r.minGrade!
  // On the German scale 1.0 is the best grade.
  return Math.round((scale === 'german' ? -diff : diff) * 100) / 100
}

function checkGrade(
  rows: readonly CandidateRequirement[],
  academic: AcademicRecord | null,
): EligibilityCheck | null {
  const graded = rows.filter((r) => describeMinimum(r) !== null)
  if (!graded.length) return null
  const base = { key: 'grade', label: 'Grade' } as const
  const published = list([...new Set(graded.map((r) => describeMinimum(r)!))], 'or')
  if (!academic)
    return { ...base, outcome: 'unknown', text: `The minimum is ${published}. Add your grade.` }

  // A minimum for school leavers says nothing about a degree grade, and the reverse.
  const level = academic.qualificationLevel
  const applicable = graded.filter((r) => !r.level || r.level === level)
  if (!applicable.length) {
    if (rows.some((r) => r.level === level)) return null
    const about = list([...new Set(graded.map((r) => LEVEL_NAME[r.level!]))], 'or')
    return {
      ...base,
      outcome: 'unknown',
      text: `The minimum of ${published} is for ${about}. You gave us your grade for ${LEVEL_NAME[level]}.`,
    }
  }

  const scale = academic.gradingScale
  const hasGrade = scale !== null && (academic.gradeValue !== null || academic.gradeText !== null)
  if (!hasGrade)
    return { ...base, outcome: 'unknown', text: `The minimum is ${published}. Add your grade.` }

  const same = applicable.filter((r) => r.scale === scale)
  if (!same.length)
    return {
      ...base,
      outcome: 'unknown',
      text: `The minimum is published as ${published}. Yours is ${describeGrade(academic)}. Grades don’t convert reliably between systems, so ask the university for the equivalent.`,
    }
  const best = same
    .map((r) => ({ r, by: margin(scale, academic, r) }))
    .sort((a, b) => b.by - a.by)[0]!
  const minimum = describeMinimum(best.r)
  const yours = describeGrade(academic)
  if (best.by >= 0)
    return {
      ...base,
      outcome: 'pass',
      text: `The minimum is ${minimum}. Yours is ${yours}.`,
    }
  const near = -best.by <= (NEAR_GRADE[scale] ?? 0)
  return {
    ...base,
    outcome: 'fail',
    near,
    text: `The minimum is ${minimum}. Yours is ${yours}, ${near ? 'just below it' : 'below it'}.`,
  }
}

// English --------------------------------------------------------------------------------------

/** "IELTS 6.5 (at least 6 in each part)" */
const describeTest = (l: CandidateLanguage) =>
  [
    LANGUAGE_TEST_LABEL[l.test],
    l.overall !== null && String(l.overall),
    l.component !== null && `(at least ${l.component} in each part)`,
  ]
    .filter(Boolean)
    .join(' ')

function checkEnglish(c: Candidate, english: StudentEnglish): EligibilityCheck | null {
  const base = { key: 'english', label: 'English' } as const
  const taught = c.teachingLanguages
  if (!c.languages.length) {
    if (taught.length && !taught.includes('English'))
      return {
        ...base,
        label: 'Language',
        outcome: 'unknown',
        text: `Taught in ${list(taught, 'and')}. We don’t have the language requirement on record.`,
      }
    return { ...base, outcome: 'unknown', text: 'The English requirement isn’t on record.' }
  }

  const asks = `Accepts ${list(c.languages.map(describeTest), 'or')}`
  switch (english.status) {
    case null:
      return { ...base, outcome: 'unknown', text: `${asks}. Tell us about your English.` }
    case 'first_language':
    case 'studied_in_english':
      return {
        ...base,
        outcome: 'unknown',
        text: `${asks}. Ask the university whether your background means you can skip the test.`,
      }
    case 'planned':
    case 'not_yet':
      return { ...base, outcome: 'todo', text: `${asks}. You would need to take one.` }
  }

  const compared = c.languages.flatMap((l) => {
    const mine = english.scores.find((s) => s.test === l.test)
    if (!mine) return []
    const name = LANGUAGE_TEST_LABEL[l.test]
    const short = l.overall === null ? 0 : l.overall - mine.overall
    const part =
      l.component === null || mine.lowestComponent === null ? 0 : l.component - mine.lowestComponent
    const result: EligibilityCheck =
      short > 0 || part > 0
        ? {
            ...base,
            outcome: 'fail',
            near: Math.max(short, part) <= NEAR_SCORE[l.test],
            text:
              short > 0
                ? `Asks for ${describeTest(l)}. Your overall score is ${mine.overall}.`
                : `Asks for ${describeTest(l)}. Your lowest part is ${mine.lowestComponent}.`,
          }
        : l.overall === null
          ? {
              ...base,
              outcome: 'unknown',
              text: `${name} is accepted, but the minimum score isn’t on record.`,
            }
          : l.component !== null && mine.lowestComponent === null
            ? {
                ...base,
                outcome: 'unknown',
                text: `Your overall ${name} score is high enough. It also needs ${l.component} in each part, so add your lowest part.`,
              }
            : {
                ...base,
                outcome: 'pass',
                text: `Asks for ${describeTest(l)}. Your score of ${mine.overall} is enough.`,
              }
    return [result]
  })
  const order = (x: EligibilityCheck) =>
    x.outcome === 'pass' ? 0 : x.outcome === 'unknown' ? 1 : x.near ? 2 : 3
  return (
    compared.sort((a, b) => order(a) - order(b))[0] ?? {
      ...base,
      outcome: 'todo',
      text: `${asks}. The test you took isn’t on that list.`,
    }
  )
}

// Everything together ------------------------------------------------------------------------------

export function checkEligibility(c: Candidate, criteria: MatchCriteria): Eligibility {
  const rules = c.requirements.filter((r) => r.level || describeMinimum(r))
  const textOnly = c.requirements.filter((r) => !r.level && !describeMinimum(r))
  const academic = [
    checkQualification(rules, criteria.academic),
    checkGrade(rules, criteria.academic),
  ].filter((x) => x !== null)

  const checks: EligibilityCheck[] = [...academic]
  if (!academic.length)
    checks.push({
      key: 'qualification',
      label: 'Entry requirements',
      outcome: 'unknown',
      text: textOnly.length
        ? 'The entry requirements are on record as text only, so read them yourself.'
        : 'The academic entry requirements aren’t on record.',
    })
  const english = checkEnglish(c, criteria.english)
  if (english) checks.push(english)
  for (const r of textOnly)
    checks.push({ key: 'other', label: 'Also asks for', outcome: 'unknown', text: r.description })

  const failed = checks.filter((x) => x.outcome === 'fail')
  const status = failed.length
    ? 'does_not_meet'
    : !academic.length || academic.some((x) => x.outcome !== 'pass')
      ? 'insufficient_information'
      : checks.every((x) => x.outcome === 'pass')
        ? 'meets'
        : 'potentially_meets'
  return { status, checks, nearMiss: failed.length > 0 && failed.every((x) => x.near) }
}
