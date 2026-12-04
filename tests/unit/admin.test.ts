import { describe, expect, it } from 'vitest'
import { ENTITIES, entityFields } from '@/features/admin/entities'
import { slugify, toDbValues, toFormState, validateFormState } from '@/features/admin/form-values'
import type { FieldDef } from '@/features/admin/types'
import { workflowOptions, type WorkflowContext } from '@/features/admin/workflow'
import { hasRole, safeRedirect, toAuthError } from '@/features/authentication/auth-context'
import { explainAdminError } from '@/services/admin'

const FIELDS: FieldDef[] = [
  { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 10 },
  { name: 'slug', label: 'Slug', type: 'slug', from: 'name' },
  { name: 'url', label: 'Website', type: 'url' },
  { name: 'year', label: 'Founded', type: 'integer', min: 800, max: 2100 },
  { name: 'open', label: 'Open', type: 'tristate' },
  { name: 'langs', label: 'Languages', type: 'tags', suggestions: [] },
  { name: 'due', label: 'Deadline', type: 'date' },
]

describe('admin form values', () => {
  it('builds clean slugs from real names', () => {
    expect(slugify('Université Grenoble Alpes')).toBe('universite-grenoble-alpes')
    expect(slugify('Taylor’s  University (KL)')).toBe('taylors-university-kl')
  })

  it('round-trips a row, keeping "unknown" distinct from "no"', () => {
    const row = {
      name: 'A',
      slug: 'a',
      url: null,
      year: 1900,
      open: null,
      langs: ['English'],
      due: '2027-01-31',
    }
    expect(toDbValues(FIELDS, toFormState(FIELDS, row))).toEqual(row)
    expect(toDbValues(FIELDS, toFormState(FIELDS, { ...row, open: false })).open).toBe(false)
  })

  it('stores a zero fee as zero, not as missing', () => {
    const fee: FieldDef[] = [
      { name: 'amount', label: 'Amount', type: 'number', required: true, min: 0 },
    ]
    expect(validateFormState(fee, { amount: '0' })).toEqual({})
    expect(toDbValues(fee, { amount: '0' })).toEqual({ amount: 0 })
  })

  it('reports each invalid field', () => {
    const errors = validateFormState(FIELDS, {
      name: ' ',
      slug: 'Not A Slug',
      url: 'javascript:alert(1)',
      year: '12.5',
      open: '',
      langs: [],
      due: '2027-13-01',
    })
    expect(Object.keys(errors).sort()).toEqual(['due', 'name', 'slug', 'url', 'year'])
  })

  it('requires an amount and its currency together on scholarships', () => {
    const { validate } = ENTITIES.scholarships
    expect(validate!({ amount: 100, currency_code: null })).toHaveProperty('currency_code')
    expect(validate!({ amount: null, currency_code: 'EUR' })).toHaveProperty('amount')
    expect(validate!({ amount: 0, currency_code: 'EUR' })).toEqual({})
  })

  it('every record type has a source field and unique field names', () => {
    for (const config of Object.values(ENTITIES)) {
      const names = entityFields(config).map((f) => f.name)
      expect(names).toContain('source_id')
      expect(new Set(names).size).toBe(names.length)
    }
  })
})

describe('programme requirements', () => {
  const children = ENTITIES.programmes.children!
  const validate = (table: string, values: Record<string, unknown>) =>
    children.find((c) => c.table === table)!.validate!(values)

  it('only accepts minimum grades that matching can check', () => {
    const check = (
      grade_scale: string | null,
      min_grade: number | null,
      min_class: string | null,
    ) => Object.keys(validate('admission_requirements', { grade_scale, min_grade, min_class }))
    expect(check(null, null, null)).toEqual([])
    expect(check('gpa_4', 3.2, null)).toEqual([])
    expect(check('uk_honours', null, 'upper_second')).toEqual([])
    expect(check(null, 3.2, null)).toEqual(['grade_scale'])
    expect(check('gpa_4', 4.2, null)).toEqual(['min_grade'])
    expect(check('german', null, null)).toEqual(['min_grade'])
    expect(check('uk_honours', 60, null)).toEqual(['min_class', 'min_grade'])
  })

  it('catches test scores on the wrong scale', () => {
    const check = (test: string, min_overall: number) =>
      Object.keys(validate('language_requirements', { test, min_overall, min_component: null }))
    expect(check('ielts', 6.5)).toEqual([])
    expect(check('ielts', 65)).toEqual(['min_overall'])
    expect(check('toefl_ibt', 90)).toEqual([])
  })
})

describe('workflowOptions', () => {
  const ctx = (over: Partial<WorkflowContext>): WorkflowContext => ({
    status: 'submitted',
    roles: ['student', 'reviewer'],
    userId: 'me',
    submittedBy: 'other',
    updatedBy: 'other',
    ...over,
  })
  const actions = (over: Partial<WorkflowContext>) =>
    workflowOptions(ctx(over)).actions.map((a) => a.action)

  it('offers review actions only for other people’s work', () => {
    expect(actions({})).toEqual(['verify', 'start_review', 'reject'])
    for (const own of [{ submittedBy: 'me' }, { updatedBy: 'me' }]) {
      expect(actions(own)).toEqual([])
      expect(workflowOptions(ctx(own)).reviewBlockedReason).toMatch(/another reviewer/)
    }
  })
  it('editors submit but never review; only admins archive', () => {
    expect(actions({ roles: ['editor'], status: 'draft' })).toEqual(['submit'])
    expect(actions({ roles: ['editor'] })).toEqual([])
    expect(actions({ roles: ['admin'], status: 'draft' })).toEqual(['submit', 'archive'])
    expect(actions({ roles: ['reviewer'], status: 'archived' })).toEqual([])
  })
  it('content is editable only as a draft or after rejection', () => {
    const editable = (
      [
        'draft',
        'submitted',
        'under_review',
        'verified',
        'rejected',
        'needs_updating',
        'archived',
      ] as const
    ).filter((status) => workflowOptions(ctx({ status })).canEdit)
    expect(editable).toEqual(['draft', 'rejected'])
  })
  it('students get nothing', () => {
    expect(workflowOptions(ctx({ roles: ['student'], status: 'draft' }))).toMatchObject({
      actions: [],
      canEdit: false,
    })
  })
})

describe('authentication helpers', () => {
  it('never redirects off the site after login', () => {
    expect(safeRedirect('/admin?x=1')).toBe('/admin?x=1')
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '', null])
      expect(safeRedirect(bad)).toBe('/')
  })
  it('treats roles as cumulative', () => {
    expect(hasRole(['student', 'admin'], 'editor')).toBe(true)
    expect(hasRole(['editor'], 'reviewer')).toBe(false)
  })
  it('does not reveal whether an email is registered', () => {
    expect(toAuthError({ message: 'Invalid login credentials' }).message).toBe(
      'That email and password don’t match an account.',
    )
  })
})

describe('explainAdminError', () => {
  it('passes on messages written for people and hides database internals', () => {
    expect(
      explainAdminError({
        code: '42501',
        message: 'You cannot review a record you submitted or last edited',
      }),
    ).toMatch(/cannot review/)
    expect(
      explainAdminError({
        code: '42501',
        message: 'new row violates row-level security policy for table "x"',
      }),
    ).not.toMatch(/row-level/)
    expect(
      explainAdminError({ code: '42501', message: 'permission denied for table audit_logs' }),
    ).not.toMatch(/audit_logs/)
    expect(
      explainAdminError({
        code: '23505',
        message: 'duplicate key value violates "universities_slug_key"',
      }),
    ).toMatch(/slug is already used/)
    expect(explainAdminError({ code: 'XX000', message: 'secret internals' })).not.toMatch(/secret/)
  })
})
