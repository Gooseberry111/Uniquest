import { describeFreshness, formatDuration, monthName } from '@/utils/format'
import { checkEligibility } from './eligibility'
import { checkFinances, feeCategory } from './finance'
import type {
  Candidate,
  CandidateIntake,
  Eligibility,
  FinancialFit,
  MatchCategory,
  MatchContext,
  MatchCriteria,
  MatchResult,
  MatchWeights,
  ScorePart,
  WeightKey,
} from './types'

/**
 * The matching rules. Deterministic: the same answers and records always give the
 * same result, and every part of the score carries the sentence that explains it.
 *
 * Two things are kept apart on purpose:
 *   eligibility  do you meet the requirements on record? (eligibility.ts)
 *   score        how closely does it fit what you asked for?
 * A high score never means you will be admitted.
 */

export const DEFAULT_WEIGHTS: MatchWeights = {
  academic: 30,
  financial: 30,
  programme: 20,
  country: 10,
  other: 10,
}

export const WEIGHT_LABEL: Record<WeightKey, string> = {
  academic: 'Academic fit',
  financial: 'Financial fit',
  programme: 'Subject',
  country: 'Country',
  other: 'Your other preferences',
}

/** A fact we don't have counts half: neither rewarded nor punished. */
const UNKNOWN = 0.5
export const STRONG_SCORE = 70
const WORTH_SHOWING = 40

type Part = Omit<ScorePart, 'key' | 'label' | 'weight' | 'unknown'> & { unknown?: boolean }
const NOT_ASKED = (text: string): Part => ({ points: null, text })

function academicPart(e: Eligibility, c: MatchCriteria): Part {
  if (!c.academic && c.english.status === null)
    return NOT_ASKED('Add your qualification and grade to include this.')
  switch (e.status) {
    case 'meets':
      return { points: 1, text: 'You meet every requirement on record.' }
    case 'potentially_meets':
      return { points: 0.75, text: 'You meet the academic minimum. Some things are left to check.' }
    case 'insufficient_information':
      return { points: UNKNOWN, unknown: true, text: 'We can’t check every requirement.' }
    case 'does_not_meet':
      return e.nearMiss
        ? { points: 0.25, text: 'You are just below a published minimum.' }
        : { points: 0, text: 'You don’t meet a published requirement.' }
  }
}

function financialPart(f: FinancialFit): Part {
  if (!f.asked) return NOT_ASKED(`${f.text} Add your budget to include this.`)
  return { points: f.points ?? UNKNOWN, unknown: f.points === null, text: f.text }
}

function subjectPart(c: Candidate, m: MatchCriteria, ctx: MatchContext): Part {
  const wanted = m.goals.subjectIds
  if (!wanted.length) return NOT_ASKED('You’re open to any subject.')
  if (!c.subjectId) return { points: UNKNOWN, unknown: true, text: 'Its subject isn’t on record.' }
  const area = ctx.subjectParents.get(c.subjectId) ?? null
  if (wanted.includes(c.subjectId) || (area && wanted.includes(area)))
    return { points: 1, text: `${c.subjectName} is what you asked for.` }
  const areas = wanted.map((id) => ctx.subjectParents.get(id) ?? null)
  if (areas.includes(c.subjectId))
    return { points: 0.6, text: `${c.subjectName} covers the subject you chose.` }
  if (area && areas.includes(area))
    return { points: 0.4, text: `${c.subjectName} is related to the subject you chose.` }
  return { points: 0, text: `${c.subjectName} isn’t a subject you chose.` }
}

function countryPart(c: Candidate, m: MatchCriteria, ctx: MatchContext): Part {
  const wanted = m.goals.countryIds
  if (!wanted.length) return NOT_ASKED('You’re open to any country.')
  if (wanted.includes(c.country.id))
    return { points: 1, text: `${c.country.name} is on your list.` }
  return wanted.some((id) => ctx.countryRegions.get(id) === c.country.region)
    ? {
        points: 0.5,
        text: `${c.country.name} isn’t on your list, but it’s in the same region as a country that is.`,
      }
    : { points: 0, text: `${c.country.name} isn’t on your list.` }
}

function otherPart(c: Candidate, m: MatchCriteria): Part {
  const { intakeMonth, maxDurationMonths, institutionType } = m.goals
  const answers: { points: number; unknown?: boolean; text: string }[] = []
  if (intakeMonth !== null) {
    const month = monthName(intakeMonth)
    answers.push(
      !c.intakes.length
        ? { points: UNKNOWN, unknown: true, text: 'Start dates aren’t on record.' }
        : c.intakes.some((i) => i.month === intakeMonth)
          ? { points: 1, text: `Starts in ${month}.` }
          : { points: 0, text: `Doesn’t start in ${month}.` },
    )
  }
  if (maxDurationMonths !== null)
    answers.push(
      c.durationMonths === null
        ? { points: UNKNOWN, unknown: true, text: 'Its length isn’t on record.' }
        : c.durationMonths <= maxDurationMonths
          ? { points: 1, text: `Takes ${formatDuration(c.durationMonths)}.` }
          : { points: 0, text: `Takes ${formatDuration(c.durationMonths)}, longer than you want.` },
    )
  if (institutionType !== null) {
    const type = c.university.institutionType
    answers.push(
      type === null
        ? {
            points: UNKNOWN,
            unknown: true,
            text: 'Whether it’s public or private isn’t on record.',
          }
        : {
            points: type === institutionType ? 1 : 0,
            text: `It’s a ${type} university${type === institutionType ? '' : `, and you prefer ${institutionType}`}.`,
          },
    )
  }
  if (!answers.length) return NOT_ASKED('You have no other preferences.')
  return {
    points: answers.reduce((sum, a) => sum + a.points, 0) / answers.length,
    unknown: answers.every((a) => a.unknown),
    text: answers.map((a) => a.text).join(' '),
  }
}

/** Weighted share of the points available. Categories you skipped are left out. */
export function scoreOf(parts: readonly ScorePart[]): number | null {
  const counted = parts.filter((p) => p.points !== null && p.weight > 0)
  const total = counted.reduce((sum, p) => sum + p.weight, 0)
  if (!total) return null
  return Math.round((counted.reduce((sum, p) => sum + p.points! * p.weight, 0) / total) * 100)
}

// Deadlines ------------------------------------------------------------------------------------

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function deadlines(c: Candidate, m: MatchCriteria, today: Date) {
  const category = feeCategory(m.budget.nationality, c.country.iso2)
  const mine = c.intakes.filter((i) => !i.appliesTo || i.appliesTo === category)
  const inMonth = mine.filter((i) => i.month === m.goals.intakeMonth)
  const relevant: CandidateIntake[] = inMonth.length ? inMonth : mine
  const dates = relevant.flatMap((i) => (i.deadline ? [i.deadline] : [])).sort()
  const next = dates.find((d) => d >= isoDay(today)) ?? null
  return { next, allPassed: dates.length > 0 && next === null, known: dates.length > 0 }
}

// Categories --------------------------------------------------------------------------------------

function categorise(
  score: number | null,
  e: Eligibility,
  f: FinancialFit,
  c: Candidate,
  m: MatchCriteria,
): MatchCategory | null {
  const s = score ?? 0
  if (e.status === 'does_not_meet') return e.nearMiss && s >= WORTH_SHOWING ? 'reach' : null
  if (s >= STRONG_SCORE && e.status !== 'insufficient_information') return 'strong'
  if (f.comfortable && s >= WORTH_SHOWING) return 'budget'
  if (
    c.scholarships.some((x) => x.nationalityKnown) &&
    m.budget.scholarshipNeed !== 'not_needed' &&
    s >= WORTH_SHOWING
  )
    return 'scholarship'
  return 'alternative'
}

// One programme --------------------------------------------------------------------------------------

export function matchOne(c: Candidate, m: MatchCriteria, ctx: MatchContext): MatchResult {
  const eligibility = checkEligibility(c, m)
  const finance = checkFinances(c, m.budget, ctx.rates)
  const raw: Record<WeightKey, Part> = {
    academic: academicPart(eligibility, m),
    financial: financialPart(finance),
    programme: subjectPart(c, m, ctx),
    country: countryPart(c, m, ctx),
    other: otherPart(c, m),
  }
  const parts = (Object.keys(raw) as WeightKey[]).map((key): ScorePart => ({
    key,
    label: WEIGHT_LABEL[key],
    weight: ctx.weights[key],
    unknown: false,
    ...raw[key],
  }))
  const score = scoreOf(parts)

  const concerns = [...finance.concerns]
  const missing = [...finance.missing]
  for (const x of eligibility.checks)
    if (x.outcome === 'unknown' && x.key !== 'other') missing.push(x.text)
  const { next, allPassed, known } = deadlines(c, m, ctx.today)
  if (allPassed)
    concerns.push('The application deadlines on record have passed. Look for the next round.')
  if (!known) missing.push('Application deadlines aren’t on record.')

  const { graduationYear } = m.academic ?? {}
  if (graduationYear && m.goals.intakeYear && graduationYear > m.goals.intakeYear)
    concerns.push(
      `You finish your current studies in ${graduationYear}, after the ${m.goals.intakeYear} start you want.`,
    )
  else if (
    graduationYear &&
    graduationYear > ctx.today.getFullYear() &&
    eligibility.checks.some((x) => x.key === 'grade' && x.outcome === 'pass')
  )
    concerns.push('This assumes you finish with the grade you gave us.')

  // Most test providers and universities treat scores as current for two years.
  const oldest = new Date(ctx.today)
  oldest.setFullYear(oldest.getFullYear() - 2)
  if (
    m.english.scores.some((s) => s.takenOn && s.takenOn < isoDay(oldest)) &&
    c.languages.some((l) => m.english.scores.some((s) => s.test === l.test))
  )
    concerns.push(
      'Your English test is more than two years old. Many universities want a newer one.',
    )

  const freshness = describeFreshness(
    c.verification.status,
    c.verification.lastVerifiedAt,
    ctx.today,
  )
  if (freshness.kind !== 'verified')
    concerns.push('This record is due for a check, so confirm the details on the official page.')
  for (const p of parts)
    if (p.key !== 'academic' && p.key !== 'financial' && p.points !== null && p.points < 0.5)
      concerns.push(p.text)

  return {
    candidate: c,
    score,
    parts,
    eligibility,
    finance,
    category: categorise(score, eligibility, finance, c, m),
    nextDeadline: next,
    strengths: parts.filter((p) => p.points !== null && p.points >= 0.75).map((p) => p.text),
    concerns: [...new Set(concerns)],
    missing: [...new Set(missing)],
  }
}

// All of them --------------------------------------------------------------------------------------------

export const CATEGORY_INFO: Record<MatchCategory, { title: string; description: string }> = {
  strong: {
    title: 'Strong matches',
    description: 'Close to what you asked for, and you meet the academic minimum on record.',
  },
  budget: {
    title: 'Budget-friendly options',
    description: 'They use no more than 80% of your budget.',
  },
  scholarship: {
    title: 'Scholarship opportunities',
    description: 'There is an open scholarship on record that accepts your nationality.',
  },
  reach: {
    title: 'Academic reach',
    description:
      'You are just below a published minimum. Ask the university before you apply, or improve your score.',
  },
  alternative: {
    title: 'Other options worth a look',
    description: 'They fit in part, or too little is on record to say more.',
  },
}
export const CATEGORIES = Object.keys(CATEGORY_INFO) as MatchCategory[]

const STATUS_ORDER = {
  meets: 0,
  potentially_meets: 1,
  insufficient_information: 2,
  does_not_meet: 3,
} as const

export interface MatchSet {
  groups: { category: MatchCategory; results: MatchResult[] }[]
  /** Recommended programmes, best first. */
  results: MatchResult[]
  /** Left out because a published requirement clearly isn't met. */
  ruledOut: MatchResult[]
}

export function matchAll(
  candidates: readonly Candidate[],
  criteria: MatchCriteria,
  ctx: MatchContext,
): MatchSet {
  const all = candidates
    .map((c) => matchOne(c, criteria, ctx))
    .sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) ||
        STATUS_ORDER[a.eligibility.status] - STATUS_ORDER[b.eligibility.status] ||
        a.missing.length - b.missing.length ||
        a.candidate.title.localeCompare(b.candidate.title) ||
        a.candidate.id.localeCompare(b.candidate.id),
    )
  const results = all.filter((r) => r.category !== null)
  return {
    results,
    ruledOut: all.filter((r) => r.category === null),
    groups: CATEGORIES.map((category) => ({
      category,
      results: results.filter((r) => r.category === category),
    })).filter((g) => g.results.length > 0),
  }
}

/** Weights from the database, or the defaults when they are missing or unusable. */
export function readWeights(value: unknown): MatchWeights {
  const v = value as Partial<Record<WeightKey, unknown>> | null
  const keys = Object.keys(DEFAULT_WEIGHTS) as WeightKey[]
  if (!v || typeof v !== 'object') return DEFAULT_WEIGHTS
  const numbers = keys.map((k) => Number(v[k]))
  const ok = numbers.every((n) => Number.isFinite(n) && n >= 0) && numbers.some((n) => n > 0)
  return ok
    ? (Object.fromEntries(keys.map((k, i) => [k, numbers[i]])) as MatchWeights)
    : DEFAULT_WEIGHTS
}
