// @vitest-environment node
/**
 * Phase 3 governance, tested against the real migrations in PGlite:
 * roles, RLS for staff, the verification workflow (including separation of
 * duties), cascading fee verification, audit logging and role management.
 */
import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

let db: PGlite
type Row = Record<string, unknown>

const USERS = {
  student: '00000000-0000-0000-0000-000000000001',
  editor: '00000000-0000-0000-0000-000000000002',
  editor2: '00000000-0000-0000-0000-000000000003',
  reviewer: '00000000-0000-0000-0000-000000000004',
  admin: '00000000-0000-0000-0000-000000000005',
} as const

async function rows<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}
async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T> {
  const r = await rows<T>(sql, params)
  return r[0] as T
}
async function transition(entity: string, id: string, to: string, notes: string | null = null) {
  return one<{ transition_record: string }>(
    'select public.transition_record($1, $2::uuid, $3::public.verification_status, $4)',
    [entity, id, to, notes],
  )
}

let germany: string
let source: string
let masterLevel: string

/** Insert a university as the current user; returns its id. */
async function createUniversity(slug: string, withSource = true): Promise<string> {
  const r = await one<{ id: string }>(
    `insert into public.universities (slug, name, country_id, institution_type, source_id, verification_status)
     values ($1, $2, $3, 'public', $4, 'verified') returning id`,
    [slug, `University ${slug}`, germany, withSource ? source : null],
  )
  return r.id
}

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  for (const [name, id] of Object.entries(USERS)) {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
      id,
      `${name}@example.org`,
      JSON.stringify({ full_name: `Test ${name}` }),
    ])
  }
  await db.exec(`
    insert into public.user_roles (user_id, role) values
      ('${USERS.editor}', 'editor'), ('${USERS.editor2}', 'editor'),
      ('${USERS.reviewer}', 'reviewer'), ('${USERS.admin}', 'admin');
    insert into public.data_sources (name, url, source_type) values ('Test source', 'https://source.example.org', 'other');
  `)
  germany = (await one<{ id: string }>(`select id from public.countries where slug = 'germany'`)).id
  source = (
    await one<{ id: string }>(
      `select id from public.data_sources where url = 'https://source.example.org'`,
    )
  ).id
  masterLevel = (
    await one<{ id: string }>(`select id from public.degree_levels where code = 'master'`)
  ).id
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('accounts and roles', () => {
  it('gives every new account a profile and the student role', async () => {
    await asUser(db, USERS.student)
    expect(await one(`select public.my_roles()::text[] as roles`)).toEqual({ roles: ['student'] })
    expect(
      await one(`select full_name from public.profiles where id = $1`, [USERS.student]),
    ).toEqual({
      full_name: 'Test student',
    })
  })

  it('treats roles as cumulative', async () => {
    await asUser(db, USERS.admin)
    expect(
      await one(`select public.is_editor() e, public.is_reviewer() r, public.is_admin() a`),
    ).toEqual({
      e: true,
      r: true,
      a: true,
    })
    await asUser(db, USERS.editor)
    expect(
      await one(`select public.is_editor() e, public.is_reviewer() r, public.is_admin() a`),
    ).toEqual({
      e: true,
      r: false,
      a: false,
    })
  })

  it('users cannot read other people’s profiles or grant themselves roles', async () => {
    await asUser(db, USERS.student)
    expect(await rows(`select id from public.profiles`)).toHaveLength(1)
    await expect(
      db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [
        USERS.student,
      ]),
    ).rejects.toThrow()
    await expect(
      db.query(`select public.set_user_role($1, 'admin', true)`, [USERS.student]),
    ).rejects.toThrow(/Only administrators/)
  })

  it('admins manage roles but can never remove the last administrator', async () => {
    await asUser(db, USERS.admin)
    await db.query(`select public.set_user_role($1, 'editor', true)`, [USERS.student])
    await asUser(db, USERS.student)
    expect(await one(`select public.is_editor() e`)).toEqual({ e: true })
    await asUser(db, USERS.admin)
    await db.query(`select public.set_user_role($1, 'editor', false)`, [USERS.student])
    await expect(
      db.query(`select public.set_user_role($1, 'admin', false)`, [USERS.admin]),
    ).rejects.toThrow(/at least one administrator/)
    await expect(
      db.query(`select public.set_user_role($1, 'student', false)`, [USERS.student]),
    ).rejects.toThrow()
  })
})

describe('creating and editing records', () => {
  it('students and guests cannot create catalogue records', async () => {
    await asUser(db, USERS.student)
    await expect(createUniversity('student-attempt')).rejects.toThrow(/row-level security/)
    await asAnon(db)
    await expect(createUniversity('anon-attempt')).rejects.toThrow()
  })

  it('new records always start as drafts owned by their creator', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('draft-start')
    const r = await one(
      `select u.verification_status, u.last_verified_at, w.created_by
         from public.universities u join public.record_workflow w on w.entity_id = u.id where u.id = $1`,
      [id],
    )
    expect(r).toEqual({
      verification_status: 'draft',
      last_verified_at: null,
      created_by: USERS.editor,
    })
  })

  it('status and review fields cannot be edited directly', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('direct-status')
    await expect(
      db.query(`update public.universities set verification_status = 'verified' where id = $1`, [
        id,
      ]),
    ).rejects.toThrow(/verification workflow/)
    await expect(
      db.query(`update public.universities set last_verified_at = now() where id = $1`, [id]),
    ).rejects.toThrow(/verification workflow/)
  })

  it('guests never see drafts; staff see everything', async () => {
    await asUser(db, USERS.editor)
    await createUniversity('hidden-draft')
    await asAnon(db)
    expect(
      await rows(`select 1 from public.universities where slug = 'hidden-draft'`),
    ).toHaveLength(0)
    await asUser(db, USERS.editor2)
    expect(
      await rows(`select 1 from public.universities where slug = 'hidden-draft'`),
    ).toHaveLength(1)
  })
})

describe('verification workflow', () => {
  it('runs draft → submitted → verified, publishes the record and logs each step', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('happy-path')
    await transition('universities', id, 'submitted')

    await asUser(db, USERS.editor2)
    await expect(transition('universities', id, 'verified')).rejects.toThrow(/Only reviewers/)

    await asUser(db, USERS.reviewer)
    await transition('universities', id, 'under_review')
    await transition('universities', id, 'verified', 'Checked against the official website')

    await asAnon(db)
    const pub = await one(
      `select verification_status, last_verified_at is not null as dated from public.universities where id = $1`,
      [id],
    )
    expect(pub).toEqual({ verification_status: 'verified', dated: true })

    await asUser(db, USERS.reviewer)
    const log = await rows<{ from_status: string; to_status: string; actor_id: string }>(
      `select from_status, to_status, actor_id from public.verification_records where entity_id = $1 order by created_at`,
      [id],
    )
    expect(log.map((l) => `${l.from_status}->${l.to_status}`)).toEqual([
      'draft->submitted',
      'submitted->under_review',
      'under_review->verified',
    ])
    expect(log[0]!.actor_id).toBe(USERS.editor)
  })

  it('nobody can review a record they submitted', async () => {
    await asUser(db, USERS.reviewer)
    const id = await createUniversity('own-submission')
    await transition('universities', id, 'submitted')
    await expect(transition('universities', id, 'verified')).rejects.toThrow(
      /cannot review a record you submitted/,
    )
  })

  it('nobody can review a record they last edited, even if someone else submitted it', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('own-edit')
    await asUser(db, USERS.reviewer)
    await db.query(
      `update public.universities set description = 'Edited by the reviewer' where id = $1`,
      [id],
    )
    await asUser(db, USERS.editor)
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await expect(transition('universities', id, 'verified')).rejects.toThrow(/last edited/)
  })

  it('requires an official source before verifying', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('no-source', false)
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await expect(transition('universities', id, 'verified')).rejects.toThrow(/official source/)
  })

  it('requires notes to reject, and rejected records can be edited and resubmitted', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('rejected-one')
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await expect(transition('universities', id, 'rejected')).rejects.toThrow(/explain/)
    await transition('universities', id, 'rejected', 'Website URL is wrong')
    await asUser(db, USERS.editor)
    await db.query(
      `update public.universities set website_url = 'https://fixed.example.org' where id = $1`,
      [id],
    )
    await transition('universities', id, 'submitted')
    expect(
      await one(
        `select u.verification_status, w.review_notes
           from public.universities u join public.record_workflow w on w.entity_id = u.id where u.id = $1`,
        [id],
      ),
    ).toEqual({
      verification_status: 'submitted',
      review_notes: null,
    })
  })

  it('verified content cannot be edited in place; a revision takes it offline until re-verified', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('revision')
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await transition('universities', id, 'verified')

    await asUser(db, USERS.editor)
    await db.query(`update public.universities set name = 'Silently changed' where id = $1`, [id])
    expect(await one(`select name from public.universities where id = $1`, [id])).toEqual({
      name: 'University revision',
    })

    await transition('universities', id, 'draft')
    await asAnon(db)
    expect(await rows(`select 1 from public.universities where id = $1`, [id])).toHaveLength(0)
  })

  it('rejects impossible transitions', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('impossible')
    await asUser(db, USERS.reviewer)
    await expect(transition('universities', id, 'verified')).rejects.toThrow(
      /cannot move from draft to verified/,
    )
  })

  it('only administrators can archive and restore', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('archive-me')
    await expect(transition('universities', id, 'archived')).rejects.toThrow(/Only administrators/)
    await asUser(db, USERS.admin)
    await transition('universities', id, 'archived')
    await transition('universities', id, 'draft')
  })
})

describe('programme children and fees', () => {
  it('fees are editable with a draft programme and verified together with it', async () => {
    await asUser(db, USERS.editor)
    const uni = await createUniversity('fees-uni')
    const prog = (
      await one<{ id: string }>(
        `insert into public.programmes (slug, university_id, title, degree_level_id, source_id)
         values ('fees-prog', $1, 'MSc Fees', $2, $3) returning id`,
        [uni, masterLevel, source],
      )
    ).id
    await db.query(
      `insert into public.tuition_fees (programme_id, student_category, amount, currency_code, billing_period, academic_year, verification_status)
       values ($1, 'international', 5000, 'EUR', 'per_year', '2026/27', 'verified')`,
      [prog],
    )
    // Staff writes always reset a fee to draft.
    expect(
      await one(`select verification_status from public.tuition_fees where programme_id = $1`, [
        prog,
      ]),
    ).toEqual({
      verification_status: 'draft',
    })
    await transition('programmes', prog, 'submitted')
    // Once submitted, children are locked.
    await expect(
      db.query(
        `insert into public.programme_intakes (programme_id, intake_month, academic_year) values ($1, 9, '2027/28')`,
        [prog],
      ),
    ).rejects.toThrow(/row-level security/)

    await asUser(db, USERS.reviewer)
    await transition('programmes', prog, 'verified')
    expect(
      await one(
        `select verification_status, last_verified_at is not null as dated from public.tuition_fees where programme_id = $1`,
        [prog],
      ),
    ).toEqual({ verification_status: 'verified', dated: true })
  })
})

describe('staff and public views stay separate', () => {
  it('staff browsing the public site see only what visitors see', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('site-view')
    for (const user of [USERS.editor, USERS.admin]) {
      await asUser(db, user, 'site')
      expect(await rows(`select 1 from public.universities where id = $1`, [id])).toHaveLength(0)
      expect(
        await rows(`select 1 from public.search_universities(p_query => 'site-view')`),
      ).toHaveLength(0)
    }
    const site = await one(`select universities from public.platform_stats()`)
    await asAnon(db)
    expect(site).toEqual(await one(`select universities from public.platform_stats()`))
  })

  it('the admin header grants nothing without a staff role', async () => {
    await asUser(db, USERS.student)
    expect(
      await rows(`select 1 from public.universities where verification_status = 'submitted'`),
    ).toHaveLength(0)
    expect(await rows(`select 1 from public.record_workflow`)).toHaveLength(0)
  })

  it('staff identities and review notes are never on publicly readable tables', async () => {
    await asSuperuser(db)
    const leaks = await rows(
      `select table_name, column_name from information_schema.columns
        where table_schema = 'public' and table_name in ('universities', 'programmes', 'scholarships')
          and column_name ~ '(_by|notes)$' and column_name <> 'deadline_notes'`,
    )
    expect(leaks).toEqual([])
    await asAnon(db)
    for (const table of [
      'record_workflow',
      'verification_records',
      'audit_logs',
      'profiles',
      'user_roles',
    ])
      await expect(db.query(`select 1 from public.${table}`)).rejects.toThrow(/permission denied/)
  })

  it('guests cannot call staff functions', async () => {
    await asAnon(db)
    await expect(db.query(`select public.admin_overview()`)).rejects.toThrow(/permission denied/)
    await expect(db.query(`select * from public.staff_names('{}')`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(
      db.query(`select public.set_user_role($1, 'admin', true)`, [USERS.student]),
    ).rejects.toThrow(/permission denied/)
  })

  it('internal history cannot be forged or erased, even by admins', async () => {
    await asUser(db, USERS.admin)
    for (const sql of [
      'delete from public.audit_logs',
      'delete from public.verification_records',
      'update public.record_workflow set updated_by = null',
    ])
      await expect(db.query(sql)).rejects.toThrow(/permission denied/)
  })
})

describe('editing sub-records counts as editing the record', () => {
  it('a reviewer who changed only a fee cannot verify the programme', async () => {
    await asUser(db, USERS.editor)
    const uni = await createUniversity('child-edit-uni')
    const { id: prog } = await one<{ id: string }>(
      `insert into public.programmes (slug, university_id, title, degree_level_id, source_id)
       values ('child-edit', $1, 'MSc Child Edit', $2, $3) returning id`,
      [uni, masterLevel, source],
    )
    await asUser(db, USERS.reviewer)
    await db.query(
      `insert into public.tuition_fees (programme_id, student_category, amount, currency_code, billing_period, academic_year)
       values ($1, 'international', 100, 'EUR', 'per_year', '2026/27')`,
      [prog],
    )
    await asUser(db, USERS.editor)
    await transition('programmes', prog, 'submitted')
    await asUser(db, USERS.reviewer)
    await expect(transition('programmes', prog, 'verified')).rejects.toThrow(/last edited/)
    await asUser(db, USERS.admin)
    await transition('programmes', prog, 'verified')
  })

  it('reviewing is not editing: a reviewer can return a record and verify it later', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('review-twice')
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await transition('universities', id, 'rejected', 'Add a description')
    await asUser(db, USERS.editor)
    await db.query(`update public.universities set description = 'Added' where id = $1`, [id])
    await transition('universities', id, 'submitted')
    await asUser(db, USERS.reviewer)
    await transition('universities', id, 'verified')
  })

  it('admins can delete a never-published draft together with its workflow row', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('delete-me')
    await db.query(`insert into public.campuses (university_id, name) values ($1, 'Main')`, [id])
    await db.query(`delete from public.universities where id = $1`, [id])
    expect(await rows(`select 1 from public.universities where id = $1`, [id])).toHaveLength(1)
    await asUser(db, USERS.admin)
    await db.query(`delete from public.universities where id = $1`, [id])
    expect(
      await rows(`select 1 from public.record_workflow where entity_id = $1`, [id]),
    ).toHaveLength(0)
  })
})

describe('audit log', () => {
  it('records who changed what', async () => {
    await asUser(db, USERS.editor)
    const id = await createUniversity('audited')
    await db.query(`update public.universities set description = 'New description' where id = $1`, [
      id,
    ])
    await asUser(db, USERS.admin)
    const log = await rows<{
      action: string
      changed_columns: string[] | null
      changed_by: string
    }>(
      `select action, changed_columns, changed_by from public.audit_logs where table_name = 'universities' and record_key = $1 order by id`,
      [id],
    )
    expect(log.map((l) => l.action)).toEqual(['INSERT', 'UPDATE'])
    expect(log[1]!.changed_columns).toEqual(['description'])
    expect(log.every((l) => l.changed_by === USERS.editor)).toBe(true)
  })

  it('is not readable by students or guests', async () => {
    await asUser(db, USERS.student)
    expect(await rows(`select 1 from public.audit_logs`)).toHaveLength(0)
    await asAnon(db)
    await expect(db.query(`select 1 from public.audit_logs`)).rejects.toThrow(/permission denied/)
  })
})

describe('curated dataset', () => {
  it('loads 92 universities across all 31 countries as submitted, each with an official source', async () => {
    await asUser(db, USERS.admin)
    const r = await one<{ total: number; countries: number; submitted: number; sourced: number }>(
      `select count(*)::int total, count(distinct country_id)::int countries,
              count(*) filter (where verification_status = 'submitted')::int submitted,
              count(*) filter (where source_id is not null)::int sourced
         from public.universities u
         where not exists (select 1 from public.record_workflow w where w.entity_id = u.id)`,
    )
    expect(r).toEqual({ total: 92, countries: 31, submitted: 92, sourced: 92 })
  })

  it('can be run again without duplicating or overwriting anything', async () => {
    await asSuperuser(db)
    const count = () =>
      one(`select (select count(*)::int from public.universities) u,
                  (select count(*)::int from public.cities) c,
                  (select count(*)::int from public.data_sources) s`)
    const before = await count()
    await db.exec(
      readFileSync('supabase/migrations/20261201090200_curated_universities.sql', 'utf8'),
    )
    expect(await count()).toEqual(before)
  })

  it('keeps the unverified dataset out of public view', async () => {
    await asAnon(db)
    expect(
      await rows(`select 1 from public.universities where slug = 'university-of-ghana'`),
    ).toHaveLength(0)
  })

  it('can be verified by a reviewer, since no person submitted it', async () => {
    await asUser(db, USERS.reviewer)
    const { id } = await one<{ id: string }>(
      `select id from public.universities where slug = 'university-of-ghana'`,
    )
    await transition('universities', id, 'verified', 'Checked against ug.edu.gh')
    await asAnon(db)
    expect(
      await rows(`select 1 from public.universities where slug = 'university-of-ghana'`),
    ).toHaveLength(1)
  })
})

describe('admin overview', () => {
  it('summarises the catalogue for staff only', async () => {
    await asUser(db, USERS.admin)
    const { admin_overview: o } = await one<{ admin_overview: Record<string, unknown> }>(
      `select public.admin_overview()`,
    )
    expect(o).toHaveProperty('universities')
    expect(Number((o.universities as Record<string, number>).submitted)).toBeGreaterThan(80)
    expect(o.users).toBe(5)
    expect(Array.isArray(o.recent)).toBe(true)
    await asUser(db, USERS.student)
    await expect(db.query(`select public.admin_overview()`)).rejects.toThrow(/Not authorised/)
  })
})
