import { EMPTY_CRITERIA } from '@/features/matching/criteria'
import { DEFAULT_WEIGHTS } from '@/features/matching/engine'
import type { Candidate, MatchContext, MatchCriteria } from '@/features/matching/types'

/** Fictional records for testing the matching rules. Never shown to anyone. */

export const TODAY = new Date(2026, 11, 4)

export const ctx: MatchContext = {
  weights: DEFAULT_WEIGHTS,
  rates: { perEuro: { USD: 1.25, GHS: 12.5, GBP: 0.8 }, date: '2026-12-03' },
  subjectParents: new Map([
    ['computing', null],
    ['data-science', 'computing'],
    ['software', 'computing'],
    ['law', null],
  ]),
  countryRegions: new Map([
    ['ghana', 'Africa'],
    ['kenya', 'Africa'],
    ['germany', 'Europe'],
  ]),
  today: TODAY,
}

/** A complete record: every fact is known. */
export const candidate = (changes: Partial<Candidate> = {}): Candidate => ({
  id: 'p1',
  slug: 'msc-data-science',
  title: 'MSc Data Science',
  durationMonths: 24,
  teachingLanguages: ['English'],
  subjectId: 'data-science',
  subjectName: 'Data Science',
  university: { slug: 'example', name: 'Example University', institutionType: 'public' },
  cityName: 'Munich',
  country: { id: 'germany', slug: 'germany', name: 'Germany', iso2: 'DE', region: 'Europe' },
  tuition: [
    {
      category: 'international',
      annual: 8000,
      currency: 'EUR',
      period: 'per_year',
      year: '2027/28',
    },
  ],
  living: [
    { category: 'accommodation', min: 400, max: 600, currency: 'EUR', year: 2026, city: false },
    { category: 'food', min: 200, max: 300, currency: 'EUR', year: 2026, city: false },
  ],
  intakes: [{ month: 9, year: '2027/28', deadline: '2027-05-31', appliesTo: null }],
  requirements: [
    {
      description: 'A bachelor’s degree',
      level: 'bachelor',
      scale: 'gpa_4',
      minGrade: 3,
      minClass: null,
    },
  ],
  languages: [{ test: 'ielts', overall: 6.5, component: 6 }],
  scholarships: [],
  verification: { status: 'verified', lastVerifiedAt: '2026-11-01T00:00:00Z' },
  ...changes,
})

/** A student who meets everything the candidate above asks for. */
export const student = (changes: Partial<MatchCriteria> = {}): MatchCriteria => ({
  goals: {
    ...EMPTY_CRITERIA.goals,
    degreeLevelId: 'master',
    countryIds: ['germany'],
    subjectIds: ['data-science'],
    intakeMonth: 9,
    intakeYear: 2027,
  },
  academic: {
    qualificationLevel: 'bachelor',
    fieldOfStudy: null,
    gradingScale: 'gpa_4',
    gradeValue: 3.4,
    gradeText: null,
    graduationYear: 2025,
  },
  english: {
    status: 'taken',
    scores: [{ test: 'ielts', overall: 7, lowestComponent: 6.5, takenOn: '2026-05-01' }],
  },
  budget: {
    nationality: 'GH',
    currency: 'USD',
    maxTuitionPerYear: 15000,
    maxTotalPerYear: 30000,
    scholarshipNeed: 'preferred',
  },
  ...changes,
})
