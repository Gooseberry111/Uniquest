// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handle } from '../../supabase/functions/assistant/index.ts'
import { respond } from '@/features/assistant/respond'
import {
  applySettings,
  settingsSchema,
  type AssistantSettings,
} from '@/features/assistant/settings'
import { EMPTY_CRITERIA, type References } from '@/features/matching/criteria'
import { page, universityDetail } from '../fixtures/catalog'
import { catalogMock } from '../helpers/catalog-mock'

vi.mock('@/services/catalog', async () => (await import('../helpers/catalog-mock')).catalogMock)

const LISTS: Record<string, object[]> = {
  degree_levels: [
    { code: 'bachelor', name: 'Bachelor’s' },
    { code: 'master', name: 'Master’s' },
  ],
  subject_categories: [{ slug: 'finance', name: 'Finance' }],
  countries: [
    { slug: 'canada', name: 'Canada' },
    { slug: 'germany', name: 'Germany' },
  ],
}

const settings = (s: Partial<AssistantSettings> = {}): AssistantSettings => ({
  intent: 'match',
  degreeLevel: null,
  subjects: [],
  countries: [],
  regions: [],
  institutionType: null,
  intakeMonth: null,
  intakeYear: null,
  maxDurationMonths: null,
  qualification: null,
  gradingScale: null,
  grade: null,
  graduationYear: null,
  englishStatus: null,
  englishScores: [],
  nationality: null,
  currency: null,
  maxTuitionPerYear: null,
  maxTotalPerYear: null,
  scholarshipNeed: null,
  universityNames: [],
  sort: 'best',
  unclear: null,
  ...s,
})

describe('the server function', () => {
  interface Call {
    url: string
    headers: Record<string, string>
    body: string
  }
  function server({
    answer = settings() as unknown,
    quota = { status: 200, body: 39 as unknown },
    openai = 200,
    key = 'sk-secret',
  } = {}) {
    const calls: Call[] = []
    const fake = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({
        url,
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: String(init?.body ?? ''),
      })
      if (url.endsWith('/rpc/use_assistant')) return Response.json(quota.body, quota)
      if (url.startsWith('https://api.openai.com/'))
        return Response.json(
          {
            output: [
              { type: 'reasoning' },
              {
                type: 'message',
                content:
                  answer === null
                    ? [{ type: 'refusal', refusal: 'No' }]
                    : [{ type: 'output_text', text: JSON.stringify(answer) }],
              },
            ],
          },
          { status: openai },
        )
      return Response.json(LISTS[/rest\/v1\/([a-z_]+)/.exec(url)![1]!])
    }
    const env: Record<string, string | undefined> = {
      SUPABASE_URL: 'https://db.example',
      OPENAI_API_KEY: key,
    }
    const send = async (body: unknown, headers: Record<string, string> = {}) => {
      const res = await handle(
        new Request('https://fn.example/assistant', {
          method: 'POST',
          headers: { authorization: 'Bearer ada', apikey: 'public', ...headers },
          body: typeof body === 'string' ? body : JSON.stringify(body),
        }),
        { env: (n) => env[n], fetch: fake as typeof fetch },
      )
      return { status: res.status, body: (await res.json()) as Record<string, unknown> }
    }
    return { calls, send, paid: () => calls.filter((c) => c.url.includes('openai')) }
  }

  it('returns what it understood', async () => {
    const s = server({
      answer: settings({ degreeLevel: 'master', subjects: ['finance'], countries: ['canada'] }),
    })
    const res = await s.send({ message: 'A master’s in finance in Canada' })
    expect(res.status).toBe(200)
    expect(res.body.remaining).toBe(39)
    expect(settingsSchema.parse(res.body.settings)).toMatchObject({
      degreeLevel: 'master',
      subjects: ['finance'],
      countries: ['canada'],
    })
  })

  it('drops everything that is not on a list, in range or well formed', async () => {
    const s = server({
      answer: {
        ...settings(),
        intent: 'write_essay',
        degreeLevel: 'doctorate',
        subjects: ['finance', 'invented-subject'],
        countries: ['atlantis'],
        intakeMonth: 13,
        nationality: 'Ghana',
        currency: 'dollars',
        maxTuitionPerYear: -5,
        englishScores: [{ test: 'made_up', overall: 9 }],
        universityNames: ['<script>alert(1)</script>', 5],
        reply: 'Harvard costs $5 a year',
      },
    })
    const { settings: got } = (await s.send({ message: 'hello' })).body as {
      settings: Record<string, unknown>
    }
    expect(got).toMatchObject({
      intent: 'help',
      degreeLevel: null,
      subjects: ['finance'],
      countries: [],
      intakeMonth: null,
      nationality: null,
      currency: null,
      maxTuitionPerYear: null,
      englishScores: [],
    })
    expect(got).not.toHaveProperty('reply')
    expect(JSON.stringify(got)).not.toMatch(/[<>]/)
  })

  it('checks the student and the limits before paying for anything', async () => {
    for (const [body, status, error] of [
      [{ code: 'UQ001' }, 503, 'off'],
      [{ code: 'UQ002' }, 429, 'too_fast'],
      [{ code: 'UQ003' }, 429, 'daily_limit'],
      [{ code: 'UQ004' }, 503, 'busy'],
      [{ code: '42501' }, 401, 'signed_out'],
    ] as const) {
      const s = server({ quota: { status: 400, body } })
      expect(await s.send({ message: 'hello' })).toEqual({ status, body: { error } })
      expect(s.paid()).toEqual([])
    }
    const s = server()
    await s.send({ message: 'hello' })
    expect(s.calls[0]).toMatchObject({
      url: 'https://db.example/rest/v1/rpc/use_assistant',
      headers: { authorization: 'Bearer ada', apikey: 'public' },
    })
  })

  it('refuses bad requests, guests and a missing key without any call', async () => {
    const s = server()
    expect((await s.send('not json')).status).toBe(400)
    expect((await s.send({ message: '   ' })).status).toBe(400)
    expect((await s.send({ message: 'x'.repeat(601) })).status).toBe(400)
    expect((await s.send({ message: 'hi', earlier: ['x'.repeat(20_000)] })).status).toBe(400)
    expect((await s.send({ message: 'hi' }, { authorization: '' })).status).toBe(401)
    expect(s.calls).toEqual([])
    const off = server({ key: '' })
    expect((await off.send({ message: 'hi' })).body).toEqual({ error: 'off' })
    expect(off.calls).toEqual([])
  })

  it('sends OpenAI the message and nothing that identifies the student', async () => {
    const s = server()
    await s.send({
      message: 'What about Germany?',
      earlier: ['one', 'two', 'three', 'four', 'five'],
      settings: settings({ countries: ['canada'], universityNames: ['x'] }),
      email: 'ada@example.org',
    })
    const [call] = s.paid()
    const sent = JSON.parse(call!.body) as {
      store: boolean
      input: { content: string }[]
      text: { format: { strict: boolean } }
    }
    expect(sent.store).toBe(false)
    expect(sent.text.format.strict).toBe(true)
    expect(JSON.parse(sent.input[0]!.content)).toMatchObject({
      newMessage: 'What about Germany?',
      earlierMessages: ['two', 'three', 'four', 'five'],
      settings: { countries: ['canada'] },
    })
    expect(call!.body).not.toMatch(/ada@example|Bearer ada/)
    expect(call!.headers.authorization).toBe('Bearer sk-secret')
  })

  it('hides failures and treats a refusal as off topic', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await server({ openai: 500 }).send({ message: 'private words' })).toEqual({
      status: 502,
      body: { error: 'unavailable' },
    })
    expect(JSON.stringify(quiet.mock.calls)).not.toMatch(/private words|sk-secret/)
    const refused = await server({ answer: null }).send({ message: 'hi' })
    expect(refused.body.settings).toMatchObject({ intent: 'off_topic' })
  })
})

const refs: References = {
  levels: [
    { id: 'L1', code: 'bachelor', name: 'Bachelor’s' },
    { id: 'L2', code: 'master', name: 'Master’s' },
  ],
  subjects: [{ id: 'S1', slug: 'finance', name: 'Finance', parentId: null }],
  countries: [
    { id: 'C1', slug: 'canada', name: 'Canada', region: 'North America' },
    { id: 'C2', slug: 'germany', name: 'Germany', region: 'Europe' },
    { id: 'C3', slug: 'france', name: 'France', region: 'Europe' },
  ],
}

describe('turning settings into answers', () => {
  it('adds to what is already known', () => {
    const base = {
      ...EMPTY_CRITERIA,
      goals: { ...EMPTY_CRITERIA.goals, degreeLevelId: 'L2', countryIds: ['C1'] },
    }
    const { criteria, ignored } = applySettings(
      settings({
        regions: ['europe'],
        qualification: 'bachelor',
        gradingScale: 'gpa_4',
        grade: '3.4',
        englishScores: [{ test: 'ielts', overall: 7 }],
        currency: 'USD',
        maxTuitionPerYear: 12000,
      }),
      base,
      refs,
    )
    expect(ignored).toEqual([])
    expect(criteria).toMatchObject({
      goals: { degreeLevelId: 'L2', countryIds: ['C2', 'C3'] },
      academic: { qualificationLevel: 'bachelor', gradingScale: 'gpa_4', gradeValue: 3.4 },
      english: { status: 'taken', scores: [{ test: 'ielts', overall: 7 }] },
      budget: { currency: 'USD', maxTuitionPerYear: 12000 },
    })
  })

  it('holds chat answers to the same rules as the forms', () => {
    const { criteria, ignored } = applySettings(
      settings({
        qualification: 'bachelor',
        gradingScale: 'gpa_4',
        grade: '4.8',
        englishScores: [{ test: 'ielts', overall: 95 }],
        maxTuitionPerYear: 500,
      }),
      EMPTY_CRITERIA,
      refs,
    )
    expect(ignored).toEqual(['your grade', 'your English score', 'your budget'])
    expect(criteria).toEqual(EMPTY_CRITERIA)
  })

  it('never uses a grade without its scale', () => {
    const { criteria } = applySettings(
      settings({ qualification: 'bachelor', grade: '4.2' }),
      EMPTY_CRITERIA,
      refs,
    )
    expect(criteria.academic).toMatchObject({ gradingScale: null, gradeValue: null })
  })
})

describe('replies', () => {
  beforeEach(() => vi.clearAllMocks())
  const ask = (s: Partial<AssistantSettings>, base = EMPTY_CRITERIA) =>
    respond(settings(s), base, refs)

  it('asks for the one thing that is needed', async () => {
    expect((await ask({})).text).toBe('Which degree do you want to study?')
    const grade = await ask({ degreeLevel: 'master', qualification: 'bachelor', grade: '4.2' })
    expect(grade.text).toMatch(/^What is your 4.2 out of\?/)
    expect(grade.block?.kind).toBe('matches')
    expect((await ask({ degreeLevel: 'master', maxTotalPerYear: 9000 })).text).toMatch(/currency/)
    expect((await ask({ intent: 'country_costs' })).text).toMatch(/^Which country/)
    expect((await ask({ intent: 'compare', universityNames: ['A'] })).text).toMatch(/^Which/)
  })

  it('searches with the filters of the programme page', async () => {
    const reply = await ask({
      intent: 'programmes',
      degreeLevel: 'master',
      subjects: ['finance'],
      regions: ['europe'],
      sort: 'cheapest',
    })
    expect(catalogMock.searchProgrammes).toHaveBeenCalledWith(
      expect.objectContaining({
        levels: ['master'],
        subjects: ['finance'],
        regions: ['europe'],
        sort: 'tuition_asc',
      }),
      { pageSize: 3 },
    )
    expect(reply.text).toMatch(/^I found no published Master’s programmes in Finance in Europe\./)
    expect(reply.block).toBeUndefined()
  })

  it('compares only what is on record and names what is not', async () => {
    const found = { ...universityDetail, programmeCount: 0 } as never
    catalogMock.searchUniversities
      .mockResolvedValueOnce(page([found]))
      .mockResolvedValueOnce(page([]))
    const reply = await ask({ intent: 'compare', universityNames: ['Example', 'Nowhere'] })
    expect(reply.text).toMatch(/Nowhere isn’t published on Uniquest yet/)
    expect(reply.block).toMatchObject({ kind: 'compare', items: [found] })
  })

  it('says when costs are not on record', async () => {
    const reply = await ask({ intent: 'country_costs', countries: ['germany'] })
    expect(reply.text).toBe('We don’t have cost figures on record for Germany yet.')
  })
})
