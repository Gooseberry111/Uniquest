import { useQuery } from '@tanstack/react-query'
import type { ProgrammeFacts, UniversityFacts } from '@/features/facts/types'
import { convert, type Rates } from '@/features/finances/currency'
import { useProgrammeFacts, useRates, useUniversityFacts } from '@/features/finances/queries'
import { NO_RATES } from '@/features/finances/currency'
import { listScholarshipsByIds } from '@/services/catalog'
import type {
  CountryRef,
  DegreeLevelCode,
  ProgrammeSummary,
  ScholarshipSummary,
  UniversitySummary,
} from '@/types/catalog'
import { isoDay } from './labels'
import type { SavedItem } from './types'

/** Full records behind the saved items, in the shape the cards use. */

export function toProgrammeSummary(
  p: ProgrammeFacts,
  rates: Rates,
  today = isoDay(),
): ProgrammeSummary {
  const fee = p.tuition.find((t) => t.category === 'international')
  const deadlines = p.intakes.flatMap((i) => (i.deadline && i.deadline >= today ? i.deadline : []))
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    university: p.university,
    country: p.country,
    cityName: p.cityName,
    degreeLevel: p.degreeLevel,
    subjectName: p.subjectName,
    durationMonths: p.durationMonths,
    studyMode: p.studyMode,
    teachingLanguages: p.teachingLanguages,
    tuition: fee
      ? {
          amount: fee.amount,
          currency: fee.currency,
          billingPeriod: fee.period,
          academicYear: fee.year,
          annualEur: fee.annual === null ? null : convert(fee.annual, fee.currency, 'EUR', rates),
        }
      : null,
    intakeMonths: [...new Set(p.intakes.map((i) => i.month))].sort((a, b) => a - b),
    nextDeadline: deadlines.sort()[0] ?? null,
    hasScholarships: p.scholarships.length > 0,
    verification: p.verification,
  }
}

export function toUniversitySummary(u: UniversityFacts): UniversitySummary {
  return {
    id: u.id,
    slug: u.slug,
    name: u.name,
    shortName: null,
    institutionType: u.institutionType,
    logoUrl: u.logoUrl,
    coverImageUrl: u.coverImageUrl,
    country: u.country,
    cityName: u.cityName,
    programmeCount: u.programmeCount,
    degreeLevels: u.degreeLevels,
    minAnnualTuitionEur: u.tuitionEur?.min ?? null,
    hasScholarships: u.scholarshipCount > 0,
    verification: u.verification,
  }
}

export interface SavedRecord<T> {
  id: string
  savedAt: string
  name: string
  country: CountryRef | null
  levels: DegreeLevelCode[]
  deadline: string | null
  /** Yearly, for sorting across currencies. */
  tuitionEur: number | null
  /** What the search box looks in. */
  text: string
  record: T
}

const slugsOf = (items: readonly SavedItem[] | undefined) =>
  // A stable order, so saving something doesn't reload everything under another key.
  (items ?? []).flatMap((i) => i.record?.slug ?? []).sort()

function attach<T extends { id: string }>(
  items: readonly SavedItem[] | undefined,
  records: readonly T[] | undefined,
  describe: (r: T) => Omit<SavedRecord<T>, 'id' | 'savedAt' | 'record'>,
): SavedRecord<T>[] {
  return (items ?? []).flatMap((i) => {
    const record = records?.find((r) => r.id === i.id)
    return record ? { id: i.id, savedAt: i.savedAt, record, ...describe(record) } : []
  })
}

const join = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(' ').toLowerCase()

export function useSavedProgrammes(items: readonly SavedItem[] | undefined) {
  const slugs = slugsOf(items)
  const { data: rates = NO_RATES } = useRates()
  const query = useProgrammeFacts(slugs)
  return {
    error: query.error,
    refetch: query.refetch,
    isPending: slugs.length > 0 && query.isPending,
    list: attach<ProgrammeSummary>(
      items,
      query.data?.map((p) => toProgrammeSummary(p, rates)),
      (p) => ({
        name: p.title,
        country: p.country,
        levels: [p.degreeLevel.code],
        deadline: p.nextDeadline,
        tuitionEur: p.tuition?.annualEur ?? null,
        text: join(p.title, p.university.name, p.cityName, p.country.name, p.subjectName),
      }),
    ),
  }
}

export function useSavedUniversities(items: readonly SavedItem[] | undefined) {
  const slugs = slugsOf(items)
  const query = useUniversityFacts(slugs)
  return {
    error: query.error,
    refetch: query.refetch,
    isPending: slugs.length > 0 && query.isPending,
    list: attach<UniversitySummary>(items, query.data?.map(toUniversitySummary), (u) => ({
      name: u.name,
      country: u.country,
      levels: u.degreeLevels,
      deadline: null,
      tuitionEur: u.minAnnualTuitionEur,
      text: join(u.name, u.cityName, u.country.name),
    })),
  }
}

export function useSavedScholarships(items: readonly SavedItem[] | undefined) {
  const ids = (items ?? []).flatMap((i) => (i.record ? i.id : [])).sort()
  const query = useQuery({
    queryKey: ['scholarships-by-id', ids],
    queryFn: () => listScholarshipsByIds(ids),
    enabled: ids.length > 0,
  })
  return {
    error: query.error,
    refetch: query.refetch,
    isPending: ids.length > 0 && query.isPending,
    list: attach<ScholarshipSummary>(items, query.data, (s) => ({
      name: s.name,
      country: s.country,
      levels: s.degreeLevels,
      deadline: s.applicationDeadline,
      tuitionEur: null,
      text: join(s.name, s.providerName, s.country?.name),
    })),
  }
}

export type SavedSort = 'recent' | 'name' | 'deadline' | 'tuition'

export interface SavedFilter {
  q: string
  country: string
  level: string
  sort: SavedSort
}

/** Passed and missing deadlines come after the ones that are still open. */
export function filterSaved<T>(
  list: readonly SavedRecord<T>[],
  f: SavedFilter,
  today = isoDay(),
): SavedRecord<T>[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const open = (d: string | null) => (d && d >= today ? d : d ? `~${d}` : '~~')
  const compare: Record<SavedSort, (a: SavedRecord<T>, b: SavedRecord<T>) => number> = {
    recent: (a, b) => b.savedAt.localeCompare(a.savedAt),
    name: (a, b) => a.name.localeCompare(b.name),
    deadline: (a, b) => (open(a.deadline) < open(b.deadline) ? -1 : 1),
    tuition: (a, b) => (a.tuitionEur ?? Infinity) - (b.tuitionEur ?? Infinity) || 0,
  }
  return list
    .filter(
      (r) =>
        words.every((w) => r.text.includes(w)) &&
        (!f.country || r.country?.slug === f.country) &&
        (!f.level || r.levels.includes(f.level as DegreeLevelCode)),
    )
    .sort((a, b) => compare[f.sort](a, b) || a.name.localeCompare(b.name))
}
