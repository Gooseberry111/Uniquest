import { EU_EEA } from '@/features/matching/finance'
import { listNationalities } from '@/lib/flags'

/** Places whose people are citizens of an EU or EEA country. */
const TERRITORIES = 'AW AX BL BQ CW FO GF GL GP MF MQ NC PF PM RE SJ SX WF YT'.split(' ')

export interface NationalityRule {
  /** "only": these may apply. "except": everyone else may. */
  kind: 'only' | 'except'
  /** People from the EU and EEA are among the ones left out. */
  exceptEea: boolean
  codes: string[]
}

/** The shorter way to say who may apply: the list itself, or who is left out. */
export function describeNationalities(eligible: readonly string[]): NationalityRule {
  const left = listNationalities()
    .map((n) => n.iso2)
    .filter((c) => !eligible.includes(c))
  if (left.length >= eligible.length)
    return { kind: 'only', exceptEea: false, codes: [...eligible] }
  const exceptEea = [...EU_EEA].every((c) => left.includes(c))
  return {
    kind: 'except',
    exceptEea,
    codes: exceptEea ? left.filter((c) => !EU_EEA.has(c) && !TERRITORIES.includes(c)) : left,
  }
}
