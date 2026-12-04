import type {
  AppNotification,
  Application,
  ApplicationStatus,
  DateKind,
  DateSource,
  NotificationKind,
  NotificationPreferences,
  OwnDate,
  SavedItem,
  SavedItems,
  SavedKind,
  WorkspaceDate,
} from '@/features/workspace/types'
import { num, run, save, str, type Row } from './facts'

/** The signed-in student's own workspace. Row Level Security returns only their rows. */

const one = (v: unknown) => ((Array.isArray(v) ? v[0] : v) as Row | null | undefined) ?? null
const days = (v: unknown) => (Array.isArray(v) ? v.map(Number) : null)

// Saved items -------------------------------------------------------------------------------

const SAVED = {
  universities: {
    table: 'saved_universities',
    column: 'university_id',
    record: 'record:universities(slug,name,country:countries(name))',
    read: (r: Row) => ({ name: String(r.name), detail: str(one(r.country)?.name) }),
  },
  programmes: {
    table: 'saved_programmes',
    column: 'programme_id',
    record: 'record:programmes(slug,title,university:universities(name))',
    read: (r: Row) => ({ name: String(r.title), detail: str(one(r.university)?.name) }),
  },
  scholarships: {
    table: 'saved_scholarships',
    column: 'scholarship_id',
    record: 'record:scholarships(slug,name,provider_name)',
    read: (r: Row) => ({ name: String(r.name), detail: str(r.provider_name) }),
  },
} as const

async function listSavedOf(kind: SavedKind): Promise<SavedItem[]> {
  const { table, column, record, read } = SAVED[kind]
  const rows = await run<Row[]>((db) =>
    db.from(table).select(`${column},created_at,${record}`).order('created_at', {
      ascending: false,
    }),
  )
  return rows.map((r) => {
    const rec = one(r.record)
    return {
      id: String(r[column]),
      savedAt: String(r.created_at),
      record: rec && { slug: String(rec.slug), ...read(rec) },
    }
  })
}

export async function listSaved(): Promise<SavedItems> {
  const [universities, programmes, scholarships] = await Promise.all([
    listSavedOf('universities'),
    listSavedOf('programmes'),
    listSavedOf('scholarships'),
  ])
  return { universities, programmes, scholarships }
}

export async function setSaved(kind: SavedKind, id: string, on: boolean): Promise<void> {
  const { table, column } = SAVED[kind]
  if (!on) {
    await run((db) => db.from(table).delete().eq(column, id))
    return
  }
  try {
    await save((db) => db.from(table).insert({ [column]: id } as Row))
  } catch (error) {
    // Already saved, for example in another tab. That is what was wanted.
    if (((error as Error).cause as { code?: string } | undefined)?.code !== '23505') throw error
  }
}

// Applications -------------------------------------------------------------------------------

const APPLICATION_FIELDS =
  'id,programme_id,intake_id,programme_title,university_name,link,intake_month,intake_year,deadline,official_deadline,status,status_changed_at,notes,remind_days,updated_at,programme:programmes(slug,title,official_url,application_url),application_tasks(id,title,due_on,done,sort_order,created_at)'

function mapApplication(r: Row): Application {
  const programme = one(r.programme)
  return {
    id: String(r.id),
    programmeId: str(r.programme_id),
    programmeSlug: str(programme?.slug),
    title: str(programme?.title) ?? String(r.programme_title),
    university: String(r.university_name),
    link: str(r.link) ?? str(programme?.application_url) ?? str(programme?.official_url),
    intakeId: str(r.intake_id),
    month: num(r.intake_month),
    year: num(r.intake_year),
    deadline: str(r.deadline),
    officialDeadline: str(r.official_deadline),
    status: r.status as ApplicationStatus,
    statusChangedAt: String(r.status_changed_at),
    notes: str(r.notes),
    remindDays: days(r.remind_days),
    documents: ((r.application_tasks as Row[] | null) ?? [])
      .sort(
        (a, b) =>
          Number(a.sort_order) - Number(b.sort_order) ||
          String(a.created_at).localeCompare(String(b.created_at)) ||
          String(a.title).localeCompare(String(b.title)),
      )
      .map((t) => ({
        id: String(t.id),
        title: String(t.title),
        dueOn: str(t.due_on),
        done: Boolean(t.done),
      })),
    updatedAt: String(r.updated_at),
  }
}

export async function listApplications(): Promise<Application[]> {
  const rows = await run<Row[]>((db) =>
    db
      .from('application_plans')
      .select(APPLICATION_FIELDS)
      .order('deadline', { ascending: true, nullsFirst: false })
      .order('updated_at', { ascending: false }),
  )
  return rows.map(mapApplication)
}

/** When studies start and by when to apply. */
export interface ApplicationSchedule {
  intakeId: string | null
  month: number | null
  year: number | null
  deadline: string | null
  remindDays: number[] | null
}

const schedule = (s: ApplicationSchedule) => ({
  intake_id: s.intakeId,
  intake_month: s.month,
  intake_year: s.year,
  deadline: s.deadline,
  remind_days: s.remindDays,
})

export interface NewApplication extends ApplicationSchedule {
  /** The database takes the title and university from this record. */
  programmeId: string | null
  title: string
  university: string
  link: string | null
}

export async function createApplication(a: NewApplication): Promise<string> {
  const row = await save<Row>((db) =>
    db
      .from('application_plans')
      .insert({
        programme_id: a.programmeId,
        programme_title: a.title,
        university_name: a.university,
        link: a.link,
        ...schedule(a),
      })
      .select('id')
      .single(),
  )
  return String(row.id)
}

export type ApplicationChange =
  { status: ApplicationStatus } | { notes: string | null } | { schedule: ApplicationSchedule }

export async function updateApplication(id: string, change: ApplicationChange): Promise<void> {
  await save((db) =>
    db
      .from('application_plans')
      .update('schedule' in change ? schedule(change.schedule) : change)
      .eq('id', id),
  )
}

export async function deleteApplication(id: string): Promise<void> {
  await run((db) => db.from('application_plans').delete().eq('id', id))
}

// Document checklist

export async function addDocuments(
  applicationId: string,
  items: readonly { title: string; dueOn: string | null }[],
  /** Where the list continues. */
  from: number,
): Promise<void> {
  await save((db) =>
    db.from('application_tasks').insert(
      items.map((i, n) => ({
        application_id: applicationId,
        title: i.title,
        due_on: i.dueOn,
        sort_order: from + n,
      })),
    ),
  )
}

export async function updateDocument(
  id: string,
  change: { done: boolean } | { title: string; dueOn: string | null },
): Promise<void> {
  await save((db) =>
    db
      .from('application_tasks')
      .update('done' in change ? change : { title: change.title, due_on: change.dueOn })
      .eq('id', id),
  )
}

export async function deleteDocument(id: string): Promise<void> {
  await run((db) => db.from('application_tasks').delete().eq('id', id))
}

// Dates ---------------------------------------------------------------------------------------

/** Everything with a date, from all parts of the workspace, soonest first. */
export async function listDates(): Promise<WorkspaceDate[]> {
  const rows = await run<Row[]>((db) =>
    db.from('workspace_dates').select('*').order('due_on').order('title'),
  )
  return rows.map((r) => ({
    source: r.source as DateSource,
    itemId: String(r.item_id),
    applicationId: str(r.application_id),
    kind: (r.kind as DateKind | null) ?? null,
    title: String(r.title),
    detail: str(r.detail),
    slug: str(r.slug),
    dueOn: String(r.due_on),
    remindDays: days(r.remind_days) ?? [],
    remindersOn: Boolean(r.reminders_on),
  }))
}

export async function listOwnDates(): Promise<OwnDate[]> {
  const rows = await run<Row[]>((db) =>
    db
      .from('deadlines')
      .select('id,application_id,kind,title,due_on,notes,done,remind_days')
      .order('due_on'),
  )
  return rows.map((r) => ({
    id: String(r.id),
    applicationId: str(r.application_id),
    kind: r.kind as DateKind,
    title: String(r.title),
    dueOn: String(r.due_on),
    notes: str(r.notes),
    done: Boolean(r.done),
    remindDays: days(r.remind_days),
  }))
}

export async function saveOwnDate(d: Omit<OwnDate, 'id'> & { id: string | null }): Promise<void> {
  const values = {
    application_id: d.applicationId,
    kind: d.kind,
    title: d.title,
    due_on: d.dueOn,
    notes: d.notes,
    done: d.done,
    remind_days: d.remindDays,
  }
  await save((db) =>
    d.id ? db.from('deadlines').update(values).eq('id', d.id) : db.from('deadlines').insert(values),
  )
}

export async function deleteOwnDate(id: string): Promise<void> {
  await run((db) => db.from('deadlines').delete().eq('id', id))
}

// Notifications -------------------------------------------------------------------------------

export async function listNotifications(): Promise<AppNotification[]> {
  // Also makes the ones that are due, in case the daily job hasn't run yet.
  await run((db) => db.rpc('refresh_notifications'))
  const rows = await run<Row[]>((db) =>
    db
      .from('notifications')
      .select('id,kind,title,body,link,due_on,created_at,read_at')
      .is('dismissed_at', null)
      .order('created_at', { ascending: false })
      .limit(100),
  )
  return rows.map((r) => ({
    id: String(r.id),
    kind: r.kind as NotificationKind,
    title: String(r.title),
    body: str(r.body),
    link: String(r.link),
    dueOn: str(r.due_on),
    createdAt: String(r.created_at),
    read: r.read_at !== null,
  }))
}

export async function markNotifications(
  ids: readonly string[],
  change: 'read' | 'unread' | 'dismissed',
): Promise<void> {
  const now = new Date().toISOString()
  await run((db) =>
    db
      .from('notifications')
      .update(
        change === 'dismissed'
          ? { dismissed_at: now }
          : { read_at: change === 'read' ? now : null },
      )
      .in('id', [...ids]),
  )
}

/** Null when the student never changed anything. */
export async function getPreferences(): Promise<NotificationPreferences | null> {
  const [r] = await run<Row[]>((db) =>
    db
      .from('notification_preferences')
      .select('remind_days,applications,scholarships,programmes,updates,profile,email'),
  )
  return r
    ? {
        remindDays: days(r.remind_days) ?? [],
        applications: Boolean(r.applications),
        scholarships: Boolean(r.scholarships),
        programmes: Boolean(r.programmes),
        updates: Boolean(r.updates),
        profile: Boolean(r.profile),
        email: Boolean(r.email),
      }
    : null
}

export async function savePreferences(p: NotificationPreferences, userId: string): Promise<void> {
  const { remindDays, ...switches } = p
  await save((db) =>
    db
      .from('notification_preferences')
      .upsert({ user_id: userId, remind_days: remindDays, ...switches }, { onConflict: 'user_id' }),
  )
}

/** Whether the platform can send reminder emails at all. */
export async function emailsAvailable(): Promise<boolean> {
  const [r] = await run<Row[]>((db) =>
    db.from('platform_settings').select('value').eq('key', 'notification_emails'),
  )
  return (r?.value as { enabled?: unknown } | undefined)?.enabled === true
}

export async function unsubscribeEmails(token: string): Promise<boolean> {
  return run<boolean>((db) => db.rpc('unsubscribe_emails', { p_token: token }))
}
