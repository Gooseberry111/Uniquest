/** Currency conversion with dated rates from official sources. */

export interface RateInfo {
  date: string
  source: string
}

export interface Rates {
  /** Units per euro. */
  perEuro: Readonly<Record<string, number>>
  /** Oldest rate date in use. */
  date: string | null
  /** Date and source of each rate. */
  info?: Readonly<Record<string, RateInfo>>
}

export const NO_RATES: Rates = { perEuro: {}, date: null }

const perEuro = (code: string, rates: Rates) => (code === 'EUR' ? 1 : rates.perEuro[code])

/** Convert through the euro. Null when a rate is not on record. */
export function convert(amount: number, from: string, to: string, rates: Rates): number | null {
  if (from === to) return amount
  const a = perEuro(from, rates)
  const b = perEuro(to, rates)
  return a && b ? (amount / a) * b : null
}

export interface RateUsed {
  from: string
  to: string
  /** How many units of `to` one unit of `from` is worth. */
  rate: number
  /** The older date, when two rates are combined. */
  date: string | null
  sources: string[]
}

/** The rate behind a conversion, with where and when it comes from. */
export function rateBetween(from: string, to: string, rates: Rates): RateUsed | null {
  const rate = convert(1, from, to, rates)
  if (rate === null || from === to) return null
  const info = [from, to].flatMap((c) => (c !== 'EUR' && rates.info?.[c] ? [rates.info[c]] : []))
  return {
    from,
    to,
    rate,
    date: info.map((i) => i.date).sort()[0] ?? rates.date,
    sources: [...new Set(info.map((i) => i.source))],
  }
}

/** "1.0827", "0.0007": enough digits to be useful, whatever the size. */
export function formatRate(rate: number): string {
  return new Intl.NumberFormat('en-GB', {
    maximumSignificantDigits: rate >= 1000 ? 6 : 5,
  }).format(rate)
}

/** A rate this old may no longer reflect what a bank would give. */
export function isStale(date: string | null, today = new Date()): boolean {
  return date !== null && today.getTime() - Date.parse(date) > 14 * 86_400_000
}
