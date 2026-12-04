/** The student's own workspace: saved items, applications, dates and notifications. */

export type SavedKind = 'universities' | 'programmes' | 'scholarships'

export interface SavedItem {
  id: string
  savedAt: string
  /** Null when the record is no longer published. */
  record: { slug: string; name: string; detail: string | null } | null
}

export type SavedItems = Record<SavedKind, SavedItem[]>

export type ApplicationStatus =
  | 'planning'
  | 'preparing'
  | 'ready'
  | 'submitted'
  | 'awaiting'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'accepted'
  | 'withdrawn'

/** One document on an application's checklist. */
export interface ChecklistItem {
  id: string
  title: string
  dueOn: string | null
  done: boolean
}

export interface Application {
  id: string
  programmeId: string | null
  /** Null when the programme isn't on Uniquest, or no longer. */
  programmeSlug: string | null
  title: string
  university: string
  /** The official page, from the record or typed in by the student. */
  link: string | null
  intakeId: string | null
  month: number | null
  year: number | null
  deadline: string | null
  /** What the record said when the student chose the intake. */
  officialDeadline: string | null
  status: ApplicationStatus
  statusChangedAt: string
  notes: string | null
  /** Days before the deadline. Null means the student's usual choice. */
  remindDays: number[] | null
  documents: ChecklistItem[]
  updatedAt: string
}

export type DateKind = 'english_test' | 'interview' | 'follow_up' | 'other'

/** A date the student added. */
export interface OwnDate {
  id: string
  applicationId: string | null
  kind: DateKind
  title: string
  dueOn: string
  notes: string | null
  done: boolean
  remindDays: number[] | null
}

export type DateSource = 'application' | 'document' | 'date' | 'scholarship' | 'programme'

/** Something to do by a certain day, wherever it comes from. */
export interface WorkspaceDate {
  source: DateSource
  itemId: string
  applicationId: string | null
  kind: DateKind | null
  title: string
  detail: string | null
  slug: string | null
  dueOn: string
  remindDays: number[]
  remindersOn: boolean
}

export type NotificationKind = DateSource | 'update' | 'profile'

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  body: string | null
  link: string
  dueOn: string | null
  createdAt: string
  read: boolean
}

export interface NotificationPreferences {
  remindDays: number[]
  applications: boolean
  scholarships: boolean
  programmes: boolean
  updates: boolean
  profile: boolean
  email: boolean
}
