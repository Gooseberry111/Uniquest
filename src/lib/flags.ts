// Each flag becomes its own small static asset, loaded only when rendered.
const FLAG_URLS = import.meta.glob<string>('/node_modules/country-flag-icons/3x2/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

const byCode = new Map(
  Object.entries(FLAG_URLS).map(([path, url]) => [
    (path.split('/').pop() ?? '').replace(/\.svg$/, '').toUpperCase(),
    url,
  ]),
)

export function flagUrl(iso2: string): string | undefined {
  return byCode.get(iso2.toUpperCase())
}

export function hasFlag(iso2: string): boolean {
  return byCode.has(iso2.toUpperCase())
}

const regionNames =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en-GB'], { type: 'region' })
    : null

/** Country name in English from an ISO 3166-1 alpha-2 code ("NG" → "Nigeria"). */
export function countryNameFromCode(iso2: string): string {
  try {
    return regionNames?.of(iso2.toUpperCase()) ?? iso2
  } catch {
    return iso2
  }
}

/** Codes with a flag that nobody is a national of: the EU, test codes and uninhabited places. */
const NOT_NATIONALITIES = new Set('EU XA AQ BV HM TF UM GS IO IC AC TA'.split(' '))

/** All nationalities, sorted by English name. Also used when research data is loaded. */
export function listNationalities(): { iso2: string; name: string }[] {
  return [...byCode.keys()]
    .filter((code) => /^[A-Z]{2}$/.test(code) && !NOT_NATIONALITIES.has(code))
    .map((iso2) => ({ iso2, name: countryNameFromCode(iso2) }))
    .filter((c) => c.name !== c.iso2)
    .sort((a, b) => a.name.localeCompare(b.name))
}
