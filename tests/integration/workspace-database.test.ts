// @vitest-environment node
/** Saved items, applications, dates, reminders and emails, against the real migrations. */
import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { asAnon, asSuperuser, asUser, createTestDatabase } from '../helpers/pglite'

const NANA = '00000000-0000-0000-0000-00000000000a'
const OBI = '00000000-0000-0000-0000-00000000000b'
const ADMIN = '00000000-0000-0000-0000-00000000000c'

let db: PGlite
async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows
}
const one = async <T = string>(sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(sql, params))[0] ?? {})[0] as T
const idOf = (table: string, slug: string) =>
  one(`select id from public.${table} where slug = $1`, [slug])
const asStudent = (id: string) => asUser(db, id, 'site')

/** As if `days` had gone by: everything the student has was added earlier. */
async function age(days: number) {
  await asSuperuser(db)
  for (const t of ['application_plans', 'application_tasks', 'deadlines', 'saved_programmes'])
    await db.exec(`update public.${t} set created_at = created_at - interval '${days} days'`)
}
const day = (n: number) => one(`select (current_date + $1::integer)::text`, [n])
const made = (user = NANA) =>
  rows<{ kind: string; title: string; body: string; link: string }>(
    `select kind::text, title, body, link from public.notifications where user_id = $1 order by due_on, title`,
    [user],
  )

let kth: string
let intake: string

beforeAll(async () => {
  db = await createTestDatabase()
  await asSuperuser(db)
  for (const [id, name] of [
    [NANA, 'nana'],
    [OBI, 'obi'],
    [ADMIN, 'admin'],
  ])
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [
      id,
      `${name}@example.org`,
    ])
  await db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ADMIN])
  await asUser(db, ADMIN)
  await db.exec(`
    select public.transition_record('universities', id, 'verified') from public.universities
      where verification_status = 'submitted' and slug <> 'lund-university';
    select public.transition_record('programmes', id, 'verified') from public.programmes;`)
  await asSuperuser(db)
  kth = await idOf('programmes', 'kth-msc-computer-science')
  intake = await one(`select id from public.programme_intakes where programme_id = $1`, [kth])
}, 60_000)
afterAll(async () => {
  await db?.close()
})
beforeEach(async () => {
  await asSuperuser(db)
  await db.exec(`
    delete from public.application_plans; delete from public.deadlines; delete from public.notifications;
    delete from public.saved_programmes; delete from public.saved_universities;
    delete from public.notification_preferences; delete from public.student_preferences;`)
  await db.query(
    `update public.programme_intakes set application_deadline = current_date + 60 where id = $1`,
    [intake],
  )
})

const apply = (extra = '') =>
  one(
    `insert into public.application_plans (programme_id, programme_title, university_name, intake_id, deadline)
     values ($1, 'typed', 'typed', $2, (select application_deadline from public.programme_intakes where id = $2))
     ${extra} returning id`,
    [kth, intake],
  )

describe('privacy', () => {
  it('shows every student only their own rows, and guests nothing', async () => {
    await asStudent(NANA)
    const app = await apply()
    await db.query(`insert into public.saved_programmes (programme_id) values ($1)`, [kth])
    await db.query(
      `insert into public.application_tasks (application_id, title) values ($1, 'Transcript')`,
      [app],
    )
    await db.exec(`
      insert into public.deadlines (kind, title, due_on) values ('english_test', 'IELTS', current_date + 5);
      insert into public.notification_preferences (email) values (true)`)
    await age(40)
    await db.query(`select public.make_notifications()`)
    expect((await made()).length).toBeGreaterThan(0)

    const tables = [
      'saved_universities',
      'saved_programmes',
      'saved_scholarships',
      'application_plans',
      'application_tasks',
      'deadlines',
      'notification_preferences',
      'notifications',
      'workspace_dates',
    ]
    // Administrators have no way in either.
    for (const user of [OBI, ADMIN]) {
      await asUser(db, user)
      for (const t of tables)
        expect(await one(`select count(*)::int from public.${t}`), `${t} for ${user}`).toBe(0)
    }
    await asAnon(db)
    for (const t of tables)
      await expect(db.query(`select * from public.${t}`), t).rejects.toThrow(/permission denied/)

    await asStudent(OBI)
    await expect(
      db.query(
        `insert into public.application_tasks (application_id, title) values ($1, 'Mine now')`,
        [app],
      ),
    ).rejects.toThrow(/row-level security/)
    await expect(
      db.query(
        `insert into public.deadlines (application_id, kind, title, due_on) values ($1, 'other', 'x', current_date)`,
        [app],
      ),
    ).rejects.toThrow(/row-level security/)
    await expect(
      db.query(`insert into public.saved_programmes (user_id, programme_id) values ($1, $2)`, [
        NANA,
        kth,
      ]),
    ).rejects.toThrow(/row-level security/)
  })

  it('lets students mark notifications, but not write or change them', async () => {
    await asStudent(NANA)
    await apply()
    await age(40)
    await db.query(`select public.make_notifications()`)
    await asStudent(NANA)
    await db.exec(`update public.notifications set read_at = now()`)
    for (const sql of [
      `insert into public.notifications (user_id, kind, title, link, key) values ('${NANA}', 'profile', 'x', '/x', 'x')`,
      `update public.notifications set title = 'x'`,
      `delete from public.notifications`,
      `select public.make_notifications()`,
      `select public.send_notification_emails()`,
      `select public.daily_notifications()`,
      `update public.notification_preferences set email_token = gen_random_uuid()`,
    ])
      await expect(db.query(sql), sql).rejects.toThrow(/permission denied/)
  })

  it('saves only what is published', async () => {
    await asSuperuser(db)
    const hidden = await idOf('universities', 'lund-university')
    await asStudent(NANA)
    await expect(
      db.query(`insert into public.saved_universities (university_id) values ($1)`, [hidden]),
    ).rejects.toThrow(/row-level security/)
  })

  it('goes when the account goes', async () => {
    await asSuperuser(db)
    const gone = '00000000-0000-0000-0000-0000000000ff'
    await db.query(`insert into auth.users (id, email) values ($1, 'gone@example.org')`, [gone])
    await asStudent(gone)
    await apply()
    await db.query(`insert into public.saved_programmes (programme_id) values ($1)`, [kth])
    await db.query(`select public.delete_my_account()`)
    await asSuperuser(db)
    expect(await one(`select count(*)::int from public.application_plans`)).toBe(0)
    expect(await one(`select count(*)::int from public.saved_programmes`)).toBe(0)
  })
})

describe('applications', () => {
  it('take their names, deadline and documents from the record', async () => {
    await asSuperuser(db)
    await db.query(
      `insert into public.required_documents (programme_id, name, sort_order)
       values ($1, 'Transcript', 1), ($1, 'Passport', 2)`,
      [kth],
    )
    await asStudent(NANA)
    const id = await apply()
    const [a] = await rows(`select * from public.application_plans where id = $1`, [id])
    expect(a).toMatchObject({
      programme_title: 'MSc Computer Science',
      university_name: 'KTH Royal Institute of Technology',
      status: 'planning',
    })
    expect(a!.official_deadline).toEqual(a!.deadline)
    expect(await rows(`select title from public.application_tasks order by sort_order`)).toEqual([
      { title: 'Transcript' },
      { title: 'Passport' },
    ])
    await asSuperuser(db)
    await db.exec(`delete from public.required_documents`)
  })

  it('can be for a programme that is not on Uniquest', async () => {
    await asStudent(NANA)
    const id = await one(
      `insert into public.application_plans (programme_title, university_name, link)
       values ('MA History', 'University of Somewhere', 'https://example.org/history') returning id`,
    )
    expect(id).toBeTruthy()
    await expect(
      db.exec(
        `insert into public.application_plans (programme_title, university_name, link)
         values ('x', 'y', 'javascript:alert(1)')`,
      ),
    ).rejects.toThrow(/check constraint/)
    // An intake needs its own programme.
    await expect(
      db.query(
        `insert into public.application_plans (programme_title, university_name, intake_id) values ('x', 'y', $1)`,
        [intake],
      ),
    ).rejects.toThrow('no longer on record')
  })

  it('never move to another programme, and survive a removed record', async () => {
    await asSuperuser(db)
    const other = await idOf('programmes', 'tum-msc-data-engineering-analytics')
    await asStudent(NANA)
    const id = await apply()
    await expect(
      db.query(`update public.application_plans set programme_id = $2 where id = $1`, [id, other]),
    ).rejects.toThrow('can’t move')
    await asSuperuser(db)
    await db.exec('begin')
    await db.query(`delete from public.programme_intakes where id = $1`, [intake])
    const [a] = await rows(`select * from public.application_plans where id = $1`, [id])
    await db.exec('rollback')
    expect(a).toMatchObject({ intake_id: null, official_deadline: null })
    expect(a!.deadline).not.toBeNull()
  })

  it('are limited in number', async () => {
    await asStudent(NANA)
    await db.exec(`insert into public.application_plans (programme_title, university_name)
      select 'Programme ' || n, 'University' from generate_series(1, 50) n`)
    await expect(
      db.exec(
        `insert into public.application_plans (programme_title, university_name) values ('x', 'y')`,
      ),
    ).rejects.toThrow('You can track 50 applications')
  })
})

describe('reminders', () => {
  it('come once per step, and only the closest one', async () => {
    await asStudent(NANA)
    const id = await apply()
    await db.query(`select public.refresh_notifications()`)
    await asSuperuser(db)
    expect(await made()).toEqual([])

    // 40 days later there are 20 left, so the reminder for 30 days is due.
    await age(40)
    await db.query(
      `update public.application_plans set deadline = current_date + 20, official_deadline = current_date + 60`,
    )
    expect(await one(`select public.make_notifications()`)).toBe(1)
    expect(await one(`select public.make_notifications()`)).toBe(0)
    const when = await one(`select public.long_date(current_date + 20)`)
    expect(await made()).toEqual([
      {
        kind: 'application',
        title: `Apply by ${when}`,
        body: 'MSc Computer Science, KTH Royal Institute of Technology',
        link: `/dashboard/applications/${id}`,
      },
    ])

    // After a gap, two steps have passed: one reminder, not two.
    await db.exec(`delete from public.notifications;
      update public.application_plans set deadline = current_date + 1`)
    expect(await one(`select public.make_notifications()`)).toBe(1)

    // Nothing more once it is sent, or once the day has passed.
    await db.exec(`delete from public.notifications;
      update public.application_plans set status = 'submitted'`)
    expect(await one(`select public.make_notifications()`)).toBe(0)
    await db.exec(
      `update public.application_plans set status = 'planning', deadline = current_date - 1`,
    )
    expect(await one(`select public.make_notifications()`)).toBe(0)
  })

  it('stay quiet about a date the student has just entered', async () => {
    await asStudent(NANA)
    await db.exec(`insert into public.deadlines (kind, title, due_on) values
      ('english_test', 'IELTS in Accra', current_date + 5)`)
    expect(await one(`select public.refresh_notifications()`)).toBe(0)
    await age(4)
    await db.exec(`update public.deadlines set due_on = current_date + 1`)
    expect(await one(`select public.make_notifications()`)).toBe(1)
    const [n] = await made()
    expect(n).toMatchObject({
      kind: 'date',
      body: null,
      link: '/dashboard/applications?view=dates',
    })
    expect(n!.title).toMatch(/^IELTS in Accra: \d+ \w+ \d{4}$/)
  })

  it('follow the student’s choices', async () => {
    await asStudent(NANA)
    const app = await apply()
    await db.query(
      `insert into public.application_tasks (application_id, title, due_on) values ($1, 'Transcript', current_date + 2)`,
      [app],
    )
    await db.exec(`
      insert into public.deadlines (kind, title, due_on, remind_days) values
        ('interview', 'Interview', current_date + 2, '{3}'), ('other', 'No reminder', current_date + 2, '{}');
      insert into public.notification_preferences (remind_days) values ('{7}')`)
    await age(30)
    await db.query(`select public.make_notifications()`)
    const titles = (await made()).map((n) => n.title.split(':')[0])
    expect(titles).toEqual(['Interview', 'Transcript'])

    await db.exec(
      `delete from public.notifications; update public.notification_preferences set applications = false`,
    )
    expect(await one(`select public.make_notifications()`)).toBe(0)
    await expect(
      db.exec(`update public.notification_preferences set remind_days = '{5}'`),
    ).rejects.toThrow(/check constraint/)
  })

  it('do not come back after they are removed', async () => {
    await asStudent(NANA)
    await apply()
    await age(40)
    await db.exec(`update public.application_plans set deadline = current_date + 7`)
    await asStudent(NANA)
    expect(await one(`select public.refresh_notifications()`)).toBe(1)
    await db.exec(`update public.notifications set dismissed_at = now()`)
    expect(await one(`select public.refresh_notifications()`)).toBe(0)
  })

  it('cover saved programmes, with the deadline for the student’s group', async () => {
    await asSuperuser(db)
    const ucph = await idOf('programmes', 'ucph-msc-social-data-science')
    const dates = () =>
      rows<{ due_on: string }>(
        `select due_on::text from public.workspace_dates where source = 'programme'`,
      )
    await asStudent(NANA)
    await db.query(`insert into public.saved_programmes (programme_id) values ($1)`, [ucph])
    expect(await dates()).toEqual([{ due_on: '2027-01-15' }])
    await db.exec(`insert into public.student_preferences (nationality_iso2) values ('FR')`)
    expect(await dates()).toEqual([{ due_on: '2027-03-01' }])
    await db.exec(`update public.student_preferences set nationality_iso2 = 'GH'`)
    expect(await dates()).toEqual([{ due_on: '2027-01-15' }])
    // An application replaces it.
    await db.query(
      `insert into public.application_plans (programme_id, programme_title, university_name) values ($1, 'x', 'y')`,
      [ucph],
    )
    expect(await dates()).toEqual([])
  })

  it('use the same student groups as the app', async () => {
    const { feeCategory } = await import('@/features/matching/finance')
    for (const [who, where] of [
      [null, 'SE'],
      ['SE', 'SE'],
      ['NO', 'SE'],
      ['GB', 'SE'],
      ['FR', 'GB'],
      ['GH', 'GH'],
      ['CH', 'DE'],
    ] as const)
      expect(await one(`select public.student_category_for($1, $2)::text`, [who, where])).toBe(
        feeCategory(who, where),
      )
    const list = readFileSync('src/features/matching/finance.ts', 'utf8').match(/'(AT BE [A-Z ]+)'/)
    expect(
      readFileSync('supabase/migrations/20261205090000_student_workspace.sql', 'utf8'),
    ).toContain(`'${list![1]}'`)
  })

  it('nudge a new student once about an empty profile', async () => {
    await asSuperuser(db)
    expect(await one(`select public.make_notifications()`)).toBe(0)
    await db.exec(`update public.profiles set created_at = now() - interval '3 days'`)
    expect(await one(`select public.make_notifications()`)).toBe(2)
    expect(await one(`select public.make_notifications()`)).toBe(0)
    expect((await made(ADMIN)).length).toBe(0)
    await db.exec(`update public.profiles set created_at = now()`)
  })
})

describe('changed deadlines', () => {
  it('move the student’s date and tell them', async () => {
    await asStudent(NANA)
    const id = await apply()
    await asSuperuser(db)
    await db.query(
      `update public.programme_intakes set application_deadline = current_date + 50 where id = $1`,
      [intake],
    )
    expect(await one(`select public.make_notifications()`)).toBe(1)
    expect(await one(`select public.make_notifications()`)).toBe(0)
    const [n] = await made()
    expect(n!.title).toBe(
      `Deadline changed to ${await one(`select public.long_date(current_date + 50)`)}`,
    )
    expect(n!.body).toContain(`It was ${await one(`select public.long_date(current_date + 60)`)}`)
    expect(
      await one(`select deadline::text from public.application_plans where id = $1`, [id]),
    ).toBe(await day(50))
  })

  it('leave a date the student set alone', async () => {
    await asStudent(NANA)
    const id = await apply()
    await db.exec(`update public.application_plans set deadline = current_date + 30`)
    await asSuperuser(db)
    await db.query(
      `update public.programme_intakes set application_deadline = null where id = $1`,
      [intake],
    )
    await db.query(`select public.make_notifications()`)
    expect((await made())[0]!.title).toBe('A deadline is no longer on record')
    expect(
      await one(`select deadline::text from public.application_plans where id = $1`, [id]),
    ).toBe(await day(30))
  })
})

describe('emails', () => {
  beforeAll(async () => {
    await asSuperuser(db)
    // What Supabase provides: the http extension and the vault.
    await db.exec(`
      create schema vault;
      create table vault.decrypted_secrets (name text, decrypted_secret text);
      create type extensions.http_header as (field varchar, value varchar);
      create type extensions.http_request as (
        method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
      create function extensions.http_header(field varchar, value varchar) returns extensions.http_header
        language sql as $$ select row(field, value)::extensions.http_header $$;
      create table public.sent (request extensions.http_request, answer integer);
      create table public.answers (status integer);
      insert into public.answers values (200);
      create function extensions.http(r extensions.http_request, out status integer) language plpgsql as $$
        begin
          status := (select a.status from public.answers a);
          insert into public.sent values (r, status);
        end $$;`)
  })
  const sent = () =>
    rows<{ uri: string; headers: string; content: string }>(
      `select (request).uri, (request).headers::text as headers, (request).content from public.sent`,
    )
  const switchOn = () =>
    db.exec(`
      delete from public.sent;
      update public.answers set status = 200;
      delete from vault.decrypted_secrets;
      insert into vault.decrypted_secrets values ('resend_api_key', 're_test');
      update public.platform_settings set value =
        '{"enabled": true, "from": "Uniquest <hello@example.org>", "site_url": "https://example.org/"}'
      where key = 'notification_emails'`)
  async function due(email: boolean) {
    await asStudent(NANA)
    await db.query(`insert into public.notification_preferences (email) values ($1)`, [email])
    await db.exec(`insert into public.deadlines (kind, title, due_on) values
      ('other', 'Send <b>form</b> & photo', current_date + 1), ('other', 'Second', current_date + 1)`)
    await age(10)
  }

  it('are off until they are set up and asked for', async () => {
    await due(true)
    await db.query(`select public.daily_notifications()`)
    expect(await sent()).toEqual([])
    await switchOn()
    await db.exec(`update public.notification_preferences set email = false`)
    expect(await one(`select public.send_notification_emails()`)).toBe(0)
    expect(await sent()).toEqual([])
  })

  it('arrive as one message, once, with a way out', async () => {
    await switchOn()
    await due(true)
    await db.query(`select public.daily_notifications()`)
    await db.query(`select public.daily_notifications()`)
    const requests = await sent()
    expect(requests).toHaveLength(1)
    expect(requests[0]!.uri).toBe('https://api.resend.com/emails/batch')
    expect(requests[0]!.headers).toContain('Bearer re_test')
    const [mail, ...others] = JSON.parse(requests[0]!.content) as Record<string, string>[]
    expect(others).toEqual([])
    const token = await one(`select email_token from public.notification_preferences`)
    const stop = `https://example.org/unsubscribe?token=${token}`
    expect(mail).toMatchObject({ to: ['nana@example.org'], from: 'Uniquest <hello@example.org>' })
    expect(mail!.subject).toMatch(/ and 1 more$/)
    expect(mail!.html).toContain('Send &lt;b&gt;form&lt;/b&gt; &amp; photo')
    expect(mail!.html).toContain(stop)
    expect(mail!.text).toContain(stop)
    expect(mail!.headers).toEqual({ 'List-Unsubscribe': `<${stop}>` })

    await asAnon(db)
    expect(await one(`select public.unsubscribe_emails(gen_random_uuid())`)).toBe(false)
    expect(await one(`select public.unsubscribe_emails($1)`, [token])).toBe(true)
    await asSuperuser(db)
    expect(await one(`select email from public.notification_preferences`)).toBe(false)
  })

  it('are tried again after a failure, and skip what was read', async () => {
    await switchOn()
    await due(true)
    await db.exec(`update public.answers set status = 500`)
    await db.query(`select public.daily_notifications()`)
    expect(
      await one(`select count(*)::int from public.notifications where emailed_at is null`),
    ).toBe(2)
    await db.exec(`update public.answers set status = 200;
      update public.notifications set read_at = now() where title like 'Second%'`)
    expect(await one(`select public.send_notification_emails()`)).toBe(1)
    const last = JSON.parse((await sent()).at(-1)!.content) as { subject: string }[]
    expect(last[0]!.subject).toMatch(/^Send <b>form<\/b> & photo: /)
    // Without a confirmed address, nothing is sent.
    await db.exec(`delete from public.sent; update public.notifications set emailed_at = null, read_at = null;
      update auth.users set email_confirmed_at = null`)
    expect(await one(`select public.send_notification_emails()`)).toBe(0)
    await db.exec(`update auth.users set email_confirmed_at = now()`)
  })
})
