import { describe, expect, it } from 'vitest'
import {
  duplicateKey,
  exportHeader,
  MAX_IMPORT_ROWS,
  nameKey,
  parseCsv,
  planImport,
  recordsToCsv,
  sourceNameFor,
  toCsv,
  type Lookups,
} from '@/features/admin/csv'
import { ENTITIES } from '@/features/admin/entities'

const universities = ENTITIES.universities
const programmes = ENTITIES.programmes

const lookups: Lookups = {
  countries: [
    { value: 'c-de', label: 'Germany', group: 'Europe' },
    { value: 'c-gh', label: 'Ghana', group: 'Africa' },
  ],
  cities: [
    { value: 'city-mu', label: 'Munich', group: 'c-de' },
    { value: 'city-ac', label: 'Accra', group: 'c-gh' },
  ],
  universities: [
    { value: 'u-1', label: 'Technical University of Munich', group: 'Germany' },
    { value: 'u-2', label: 'Twin College', group: 'Germany' },
    { value: 'u-3', label: 'Twin College', group: 'Ghana' },
  ],
  degree_levels: [
    { value: 'd-ba', label: 'Bachelor' },
    { value: 'd-ma', label: 'Master' },
  ],
  subjects: [{ value: 's-cs', label: 'Computer Science' }],
}

const HEADER = 'Official name,Institution type,Country,City,Official website,Official source URL'

describe('CSV text', () => {
  it('reads quotes, commas, line breaks inside quotes and a BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ])
  })

  it('reads files saved with semicolons', () => {
    expect(parseCsv('a;b\n1,5;2\n')).toEqual([
      ['a', 'b'],
      ['1,5', '2'],
    ])
  })

  it('writes cells spreadsheets cannot run as formulas', () => {
    const csv = toCsv([
      ['name', 'note'],
      ['=HYPERLINK("x")', 'a, b'],
    ])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toContain(`"'=HYPERLINK(""x"")","a, b"`)
    // And reading it back gives the original text.
    const plan = planImport(
      universities,
      parseCsv(`${HEADER}\n${csv.split('\r\n')[1]},Public,Germany,,,https://a.example`),
      lookups,
      new Set(),
    )
    expect(plan.rows[0]!.values.name).toBe('=HYPERLINK("x")')
  })
})

describe('planning an import', () => {
  it('turns names into ids and makes a slug', () => {
    const plan = planImport(
      universities,
      parseCsv(
        `${HEADER},Founded,Feature on the homepage\nTechnische Universität Berlin,public,germany,,https://www.tu.berlin,https://www.tu.berlin/en/about,1879,no`,
      ),
      lookups,
      new Set(),
    )
    expect(plan.problems).toEqual([])
    expect(plan.rows).toHaveLength(1)
    const row = plan.rows[0]!
    expect(row.errors).toEqual([])
    expect(row.line).toBe(2)
    expect(row.values).toMatchObject({
      name: 'Technische Universität Berlin',
      slug: 'technische-universitat-berlin',
      institution_type: 'public',
      country_id: 'c-de',
      city_id: null,
      founded_year: 1879,
      is_featured: false,
    })
    expect(row.source).toEqual({ url: 'https://www.tu.berlin/en/about', name: '' })
  })

  it('looks for a city only in the row’s country', () => {
    const plan = planImport(
      universities,
      parseCsv(
        `${HEADER}\nA,Public,Germany,Accra,,https://a.example\nB,Public,Ghana,Accra,,https://a.example`,
      ),
      lookups,
      new Set(),
    )
    expect(plan.rows[0]!.errors).toEqual(['City: “Accra” was not found'])
    expect(plan.rows[1]!.values.city_id).toBe('city-ac')
  })

  it('explains each problem in a row', () => {
    const plan = planImport(
      universities,
      parseCsv(`${HEADER},Founded\n,Castle,Atlantis,,not a link,,99`),
      lookups,
      new Set(),
    )
    expect(plan.rows[0]!.errors).toEqual(
      expect.arrayContaining([
        'Institution type: “Castle” was not found',
        'Country: “Atlantis” was not found',
        'Official name: Official name is required',
        'Official website: Enter a full web address starting with https://',
        'Founded: Must be at least 800',
        'Official source URL: required, so a reviewer can check the record',
      ]),
    )
  })

  it('refuses names that match more than one record', () => {
    const plan = planImport(
      programmes,
      parseCsv(
        'Programme title,University,Degree level,Study mode,Official source URL\nData Science,Twin College,Master,full time,https://a.example',
      ),
      lookups,
      new Set(),
    )
    expect(plan.rows[0]!.errors).toContain('University: “Twin College” matches more than one entry')
  })

  it('flags records already on the site and repeated rows', () => {
    const existing = new Set([duplicateKey(universities, { name: 'Old Uni', country_id: 'c-de' })])
    const plan = planImport(
      universities,
      parseCsv(
        `${HEADER}\nOLD UNI.,Public,Germany,,,https://a.example\nNew Uni,Public,Germany,,,https://a.example\nnew  uni,Public,Germany,,,https://a.example\nNew Uni,Public,Ghana,,,https://a.example`,
      ),
      lookups,
      existing,
    )
    expect(plan.rows.map((r) => r.duplicate)).toEqual([true, false, true, false])
  })

  it('stops for missing columns, empty files and files that are too long', () => {
    expect(
      planImport(universities, parseCsv('Official name\nA'), lookups, new Set()).problems,
    ).toEqual(['These columns are missing: Institution type, Country, Official source URL.'])
    expect(planImport(universities, parseCsv(HEADER), lookups, new Set()).problems).toEqual([
      'The file has no rows under the header.',
    ])
    const long = [
      HEADER,
      ...Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => 'A,Public,Germany,,,https://a.example'),
    ]
    expect(
      planImport(universities, parseCsv(long.join('\n')), lookups, new Set()).problems,
    ).toEqual([`A file can hold up to ${MAX_IMPORT_ROWS} rows. Split it into smaller files.`])
  })

  it('lists columns it does not know, and ignores the export only ones', () => {
    const plan = planImport(
      universities,
      parseCsv(`${HEADER},Ranking,Status\nA,Public,Germany,,,https://a.example,5,verified`),
      lookups,
      new Set(),
    )
    expect(plan.ignored).toEqual(['Ranking'])
    expect(plan.rows[0]!.errors).toEqual([])
  })
})

describe('export', () => {
  it('writes names, words and the source, and imports again unchanged', () => {
    const csv = recordsToCsv(
      universities,
      [
        {
          id: 'u-9',
          name: 'Munich School',
          slug: 'munich-school',
          institution_type: 'private',
          country_id: 'c-de',
          city_id: 'city-mu',
          founded_year: 1990,
          accepts_international: true,
          is_featured: false,
          verification_status: 'verified',
          last_verified_at: '2026-12-01T10:00:00Z',
          source: { url: 'https://munich.example/about', name: 'Munich School' },
        },
      ],
      lookups,
    )
    const [header, row] = parseCsv(csv)
    expect(header).toEqual(exportHeader(universities))
    const cell = (label: string) => row![header!.indexOf(label)]
    expect(cell('Country')).toBe('Germany')
    expect(cell('City')).toBe('Munich')
    expect(cell('Institution type')).toBe('Private')
    expect(cell('Status')).toBe('verified')
    expect(cell('Last verified')).toBe('2026-12-01')
    expect(cell('Official source URL')).toBe('https://munich.example/about')

    const again = planImport(universities, parseCsv(csv), lookups, new Set())
    expect(again.ignored).toEqual([])
    expect(again.rows[0]!.errors).toEqual([])
    expect(again.rows[0]!.values).toMatchObject({
      name: 'Munich School',
      slug: 'munich-school',
      institution_type: 'private',
      country_id: 'c-de',
      city_id: 'city-mu',
      accepts_international: true,
    })
  })
})

describe('helpers', () => {
  it('compares names like the database does', () => {
    expect(nameKey('Université  Paris-Saclay!')).toBe('universitéparissaclay')
  })

  it('names a source after its site', () => {
    expect(sourceNameFor('https://www.daad.de/en/')).toBe('daad.de')
  })
})
