// @vitest-environment node
/**
 * Phase 9 error monitoring, against the real migrations in PGlite: anyone can
 * report, reports are grouped and scrubbed, only administrators read and close them.
 */
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

let db: PGlite
type Report = {
  id: number
  message: string
  stack: string | null
  path: string
  release: string | null
  occurrences: number
  resolved_at: string | null
  resolved_by: string | null
}

const STUDENT = '00000000-0000-0000-0000-000000000021'
const ADMIN = '00000000-0000-0000-0000-000000000022'

const STACK = `TypeError: x is undefined
    at render (https://uniquest.app/assets/ComparePage-DlqDIc1S.js:1:2345)
    at https://uniquest.app/assets/index-ohzO4OEz.js:9:100`

async function report(message: string, stack: string | null = STACK, path = '/compare') {
  await db.query(`select public.report_client_error($1, $2, $3, $4)`, [
    message,
    stack,
    path,
    'abc123',
  ])
}
async function reports(): Promise<Report[]> {
  await asSuperuser(db)
  return (await db.query<Report>(`select * from public.client_errors order by id`)).rows
}

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  await db.exec(`
    insert into auth.users (id, email) values
      ('${STUDENT}', 'student@example.org'), ('${ADMIN}', 'admin@example.org');
    insert into public.user_roles (user_id, role) values ('${ADMIN}', 'admin');
  `)
}, 60_000)

beforeEach(async () => {
  await asSuperuser(db)
  await db.exec(`delete from public.client_errors`)
})

afterAll(async () => {
  await db?.close()
})

describe('reporting', () => {
  it('accepts reports from guests and groups the same fault', async () => {
    await asAnon(db)
    await report('x is undefined')
    // A new build of the same code, on another page.
    await report(
      'x is undefined',
      STACK.replace('ComparePage-DlqDIc1S.js:1:2345', 'ComparePage-Zz9Yy8Xx.js:1:2400'),
      '/compare?ids=1',
    )
    await asUser(db, STUDENT, 'site')
    await report('Something else broke')
    const [first, second] = await reports()
    expect(first).toMatchObject({
      message: 'x is undefined',
      occurrences: 2,
      path: '/compare',
      release: 'abc123',
    })
    expect(second).toMatchObject({ message: 'Something else broke', occurrences: 1 })
  })

  it('keeps out what could identify a person', async () => {
    await asAnon(db)
    await report(
      'Failed for sam.student@example.org with   token eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl',
      `${STACK}\n at https://uniquest.app/auth/callback?code=secret123`,
      '/reset-password?access_token=abc#refresh_token=def',
    )
    const [row] = await reports()
    expect(row!.message).toBe('Failed for [email] with token [token]')
    expect(row!.stack).toContain('code=[hidden]')
    expect(row!.stack).not.toContain('secret123')
    expect(row!.path).toBe('/reset-password')
  })

  it('ignores empty reports and odd paths, and trims long ones', async () => {
    await asAnon(db)
    await report('   ')
    await report('A'.repeat(900), 'B'.repeat(9000), 'https://elsewhere.example/x')
    const all = await reports()
    expect(all).toHaveLength(1)
    expect(all[0]!.message).toHaveLength(500)
    expect(all[0]!.stack).toHaveLength(4000)
    expect(all[0]!.path).toBe('/')
  })

  it('stops taking new kinds of error after 100 in an hour', async () => {
    await asAnon(db)
    for (let i = 0; i < 105; i++) await report(`Error number ${i}`, null)
    expect(await reports()).toHaveLength(100)
    // Known ones still count.
    await asAnon(db)
    await report('Error number 1', null)
    expect((await reports()).find((r) => r.message === 'Error number 1')!.occurrences).toBe(2)
  })
})

describe('reading and closing', () => {
  it('shows reports to administrators only', async () => {
    await asAnon(db)
    await report('Visible to admins')
    await expect(db.query(`select * from public.client_errors`)).rejects.toMatchObject({
      code: '42501',
    })
    await asUser(db, STUDENT, 'site')
    expect((await db.query(`select * from public.client_errors`)).rows).toHaveLength(0)
    await asUser(db, ADMIN)
    expect((await db.query(`select * from public.client_errors`)).rows).toHaveLength(1)
  })

  it('lets administrators close a report, and reopens it when it happens again', async () => {
    await asAnon(db)
    await report('Comes back')
    const [row] = await reports()
    await asUser(db, STUDENT, 'site')
    await expect(
      db.query(`select public.set_client_error_resolved($1, true)`, [row!.id]),
    ).rejects.toMatchObject({ code: '42501' })
    await expect(
      db.query(`update public.client_errors set resolved_at = now()`),
    ).rejects.toMatchObject({ code: '42501' })

    await asUser(db, ADMIN)
    await db.query(`select public.set_client_error_resolved($1, true)`, [row!.id])
    expect((await reports())[0]).toMatchObject({ resolved_by: ADMIN })
    expect((await reports())[0]!.resolved_at).not.toBeNull()

    await asAnon(db)
    await report('Comes back')
    expect((await reports())[0]).toMatchObject({
      resolved_at: null,
      resolved_by: null,
      occurrences: 2,
    })

    await asUser(db, ADMIN)
    await expect(
      db.query(`select public.set_client_error_resolved(999999, true)`),
    ).rejects.toMatchObject({ code: '22023' })
    await db.query(`delete from public.client_errors where id = $1`, [row!.id])
    expect(await reports()).toHaveLength(0)
  })
})
