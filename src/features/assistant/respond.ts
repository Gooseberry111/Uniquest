import { DEGREE_LEVELS, LIVING_COST_LABEL, MONTHS } from '@/constants/catalog'
import {
  parseProgrammeFilters,
  parseScholarshipFilters,
  parseUniversityFilters,
} from '@/features/discovery/filters'
import type { References } from '@/features/matching/criteria'
import type { MatchCriteria } from '@/features/matching/types'
import { calculatorUrl, compareUrl, paths } from '@/routes/paths'
import {
  getCountry,
  getCountryTuitionOverview,
  searchProgrammes,
  searchScholarships,
  searchUniversities,
} from '@/services/catalog'
import type {
  CountryDetail,
  ProgrammeSummary,
  ScholarshipSummary,
  UniversitySummary,
} from '@/types/catalog'
import { formatMoney, pluralize } from '@/utils/format'
import { costsFor } from '@/utils/living'
import { applySettings, countriesOf, type AssistantSettings } from './settings'

/**
 * Turns settings into an answer. All of it is written here, from database records:
 * the language model only produced the settings.
 */

export interface CountryCost {
  name: string
  slug: string
  living: string | null
  tuition: string | null
}

export type AssistantBlock =
  | { kind: 'matches'; criteria: MatchCriteria }
  | { kind: 'programmes'; items: ProgrammeSummary[] }
  | { kind: 'universities'; items: UniversitySummary[] }
  | { kind: 'scholarships'; items: ScholarshipSummary[] }
  | { kind: 'compare'; items: UniversitySummary[] }
  | { kind: 'costs'; items: CountryCost[] }

export interface AssistantReply {
  text: string
  block?: AssistantBlock
  link?: { label: string; to: string }
  /** Ready-made answers to a question in the text. */
  options?: string[]
}

const SHOWN = 3
const GROWING =
  'Our catalogue only holds records checked against official pages, so this doesn’t mean nothing exists.'

export const EXAMPLES = [
  'I have a 3.4 out of 4.0 GPA in economics and want a master’s in finance in Canada',
  'Affordable master’s programmes in software engineering in Europe',
  'Scholarships for students from Ghana',
  'What does it cost to live in Germany?',
]

const HELP: AssistantReply = {
  text: 'Tell me what you want to study, where, your grades and your budget, and I’ll look for programmes that fit. I can also find universities and scholarships, compare universities, and show what a country costs.',
  options: EXAMPLES,
}

const and = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

const regionName = (slug: string) =>
  slug
    .split('-')
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ')

/** Where: regions by name, otherwise the countries. */
function places(s: AssistantSettings, refs: References): string {
  const names = [
    ...s.regions.map(regionName).map((r) => (r === 'Middle East' ? 'the Middle East' : r)),
    ...refs.countries.filter((c) => s.countries.includes(c.slug)).map((c) => c.name),
  ]
  return names.length ? ` in ${and(names.length > 4 ? [`${names.length} countries`] : names)}` : ''
}
const subjects = (s: AssistantSettings, refs: References) =>
  and(refs.subjects.filter((x) => s.subjects.includes(x.slug)).map((x) => x.name))

/** The same filters as the discovery pages, so "See all" shows the same list. */
function searchParams(s: AssistantSettings): URLSearchParams {
  const p = new URLSearchParams()
  if (s.degreeLevel) p.append('level', s.degreeLevel)
  for (const x of s.subjects) p.append('subject', x)
  for (const x of s.regions) p.append('region', x)
  // The pages read region and country together as "these countries, inside that region".
  if (!s.regions.length) for (const x of s.countries) p.append('country', x)
  return p
}

async function programmes(s: AssistantSettings, refs: References): Promise<AssistantReply> {
  const p = searchParams(s)
  if (s.institutionType) p.set('type', s.institutionType)
  if (s.intakeMonth) p.set('intake', String(s.intakeMonth))
  if (s.maxDurationMonths) p.set('max_duration', String(s.maxDurationMonths))
  if (s.sort !== 'best') p.set('sort', s.sort === 'cheapest' ? 'tuition_asc' : 'deadline')
  const found = await searchProgrammes(parseProgrammeFilters(p), { pageSize: SHOWN })
  const level = DEGREE_LEVELS.find((l) => l.code === s.degreeLevel)?.name
  const subject = subjects(s, refs)
  const what = `${level ? `${level} ` : ''}${found.total === 1 ? 'programme' : 'programmes'}${
    subject ? ` in ${subject}` : ''
  }${places(s, refs)}${s.intakeMonth ? ` starting in ${MONTHS[s.intakeMonth - 1]}` : ''}`
  if (!found.total)
    return {
      text: `I found no published ${what}. ${GROWING}`,
      link: { label: 'Browse all programmes', to: paths.programmes },
    }
  return {
    text: `I found ${found.total} ${what}${
      s.sort === 'cheapest'
        ? ', cheapest first. Programmes without a fee on record come last.'
        : s.sort === 'deadline'
          ? ', next deadline first.'
          : '.'
    }`,
    block: { kind: 'programmes', items: found.items },
    link: { label: 'See the full list', to: `${paths.programmes}?${p.toString()}` },
  }
}

async function universities(s: AssistantSettings, refs: References): Promise<AssistantReply> {
  const p = s.universityNames.length ? new URLSearchParams() : searchParams(s)
  if (s.universityNames.length) p.set('q', s.universityNames[0]!)
  else {
    if (s.institutionType) p.set('type', s.institutionType)
    if (s.sort === 'cheapest') p.set('sort', 'tuition_asc')
  }
  const found = await searchUniversities(parseUniversityFilters(p), SHOWN)
  const subject = subjects(s, refs)
  const what = s.universityNames.length
    ? `${found.total === 1 ? 'university' : 'universities'} matching “${s.universityNames[0]}”`
    : `${found.total === 1 ? 'university' : 'universities'}${subject ? ` with programmes in ${subject}` : ''}${places(s, refs)}`
  if (!found.total)
    return {
      text: `I found no published ${what}. ${GROWING}`,
      link: { label: 'Browse all universities', to: paths.universities },
    }
  return {
    text: `I found ${found.total} ${what}.`,
    block: { kind: 'universities', items: found.items },
    link: { label: 'See the full list', to: `${paths.universities}?${p.toString()}` },
  }
}

async function scholarships(
  s: AssistantSettings,
  refs: References,
  base: MatchCriteria,
): Promise<AssistantReply> {
  const p = searchParams(s)
  const nationality = s.nationality ?? base.budget.nationality
  if (nationality) p.set('nationality', nationality)
  p.set('open', '1')
  const found = await searchScholarships(parseScholarshipFilters(p), SHOWN)
  const what = `open ${found.total === 1 ? 'scholarship' : 'scholarships'}${places(s, refs)}${
    nationality ? ' for your nationality' : ''
  }`
  if (!found.total)
    return {
      text: `I found no published ${what}. ${GROWING}`,
      link: { label: 'Browse all scholarships', to: paths.scholarships },
    }
  return {
    text: `I found ${found.total} ${what}, earliest deadline first.${
      nationality ? '' : ' Tell me your nationality to leave out the ones you can’t get.'
    }`,
    block: { kind: 'scholarships', items: found.items },
    link: { label: 'See the full list', to: `${paths.scholarships}?${p.toString()}` },
  }
}

async function compare(s: AssistantSettings): Promise<AssistantReply> {
  if (s.universityNames.length < 2)
    return { text: 'Which universities should I compare? Give me two or three names.' }
  const found = await Promise.all(
    s.universityNames.map(async (name) => {
      const { items } = await searchUniversities(
        parseUniversityFilters(new URLSearchParams({ q: name })),
        1,
      )
      return { name, item: items[0] }
    }),
  )
  const items = [...new Map(found.flatMap((f) => (f.item ? [[f.item.id, f.item]] : []))).values()]
  const missing = found.filter((f) => !f.item).map((f) => f.name)
  const gap = missing.length
    ? `${and(missing)} ${missing.length === 1 ? 'isn’t' : 'aren’t'} published on Uniquest yet.`
    : ''
  if (!items.length) return { text: `${gap} ${GROWING}` }
  return {
    text: `${items.length > 1 ? 'This is what we have on record for each.' : 'I could only find one of them.'} ${gap}`.trim(),
    block: { kind: 'compare', items },
    link: {
      label: 'Open the full comparison',
      to: compareUrl(
        'universities',
        items.map((i) => i.slug),
      ),
    },
  }
}

/** "€900 to €1,200 a month", from the country-wide figures on record. */
function livingText(c: CountryDetail): string | null {
  const rows = costsFor(c.livingCosts, null)
  if (!rows.length) return null
  const currency = rows[0]!.currency
  if (rows.some((r) => r.currency !== currency)) return null
  const sum = (key: 'monthlyMin' | 'monthlyMax') => rows.reduce((n, r) => n + r[key], 0)
  const [min, max] = [sum('monthlyMin'), sum('monthlyMax')]
  const covers =
    rows[0]!.category === 'total'
      ? ''
      : `, covering ${and(rows.map((r) => LIVING_COST_LABEL[r.category].toLowerCase()))}`
  return `${formatMoney(min, currency)}${max > min ? ` to ${formatMoney(max, currency)}` : ''} a month${covers}. An estimate for ${Math.min(...rows.map((r) => r.referenceYear))}.`
}

async function countryCosts(s: AssistantSettings, refs: References): Promise<AssistantReply> {
  const wanted = countriesOf(s, refs).slice(0, SHOWN)
  if (!wanted.length) return { text: 'Which country would you like to know about?' }
  const [details, tuition] = await Promise.all([
    Promise.all(wanted.map((c) => getCountry(c.slug))),
    getCountryTuitionOverview(),
  ])
  const items = wanted.map((c, i): CountryCost => {
    const t = tuition.find((x) => x.country.slug === c.slug)
    return {
      name: c.name,
      slug: c.slug,
      living: details[i] ? livingText(details[i]) : null,
      tuition: t
        ? `Half of the ${pluralize(t.sampleSize, 'programme')} on record cost less than ${formatMoney(t.medianAnnualTuitionEur, 'EUR')} a year for international students.`
        : null,
    }
  })
  return {
    text: items.some((i) => i.living || i.tuition)
      ? 'This is what we have on record.'
      : `We don’t have cost figures on record for ${and(items.map((i) => i.name))} yet.`,
    block: { kind: 'costs', items },
    link: {
      label: 'Work out your own costs',
      to: calculatorUrl({ country: items[0]!.slug }),
    },
  }
}

function match(s: AssistantSettings, base: MatchCriteria, refs: References): AssistantReply {
  const { criteria, ignored } = applySettings(s, base, refs)
  if (!criteria.goals.degreeLevelId)
    return {
      text: 'Which degree do you want to study?',
      options: ['A bachelor’s degree', 'A master’s degree', 'A PhD'],
    }
  const block = { kind: 'matches', criteria } as const
  if (s.grade && !s.gradingScale)
    return {
      text: `What is your ${s.grade} out of? Grades mean different things in different systems, so I haven’t used it yet.`,
      options: ['It’s out of 4.0', 'It’s out of 5.0', 'It’s out of 10', 'It’s a percentage'],
      block,
    }
  if (s.grade && !criteria.academic)
    return {
      text: 'Which qualification is that grade for? I haven’t used it yet.',
      options: ['Secondary school', 'A diploma', 'A bachelor’s degree', 'A master’s degree'],
      block,
    }
  if ((s.maxTuitionPerYear !== null || s.maxTotalPerYear !== null) && !criteria.budget.currency)
    return {
      text: 'Which currency is your budget in? I haven’t used it yet.',
      options: ['US dollars', 'Euros', 'Pounds'],
      block,
    }
  return {
    text: ignored.length
      ? `I couldn’t use ${and(ignored)}, because the numbers don’t fit. Here is how things look without ${ignored.length === 1 ? 'it' : 'them'}.`
      : 'I compared your answers with every published programme that could fit.',
    block,
  }
}

export async function respond(
  s: AssistantSettings,
  base: MatchCriteria,
  refs: References,
): Promise<AssistantReply> {
  switch (s.intent) {
    case 'match':
      return match(s, base, refs)
    case 'programmes':
      return programmes(s, refs)
    case 'universities':
      return universities(s, refs)
    case 'scholarships':
      return scholarships(s, refs, base)
    case 'compare':
      return compare(s)
    case 'country_costs':
      return countryCosts(s, refs)
    case 'off_topic':
      return {
        ...HELP,
        text: `I can only help with finding where to study. ${HELP.text}`,
      }
    case 'help':
      return HELP
  }
}
