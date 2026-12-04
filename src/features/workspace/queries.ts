import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/authentication/auth-context'
import { notify } from '@/lib/notice'
import { paths } from '@/routes/paths'
import {
  addDocuments,
  createApplication,
  deleteApplication,
  deleteDocument,
  deleteOwnDate,
  emailsAvailable,
  getPreferences,
  listApplications,
  listDates,
  listNotifications,
  listOwnDates,
  listSaved,
  markNotifications,
  saveOwnDate,
  savePreferences,
  setSaved,
  updateApplication,
  updateDocument,
  type ApplicationChange,
} from '@/services/workspace'
import { DEFAULT_PREFERENCES } from './labels'
import type { AppNotification, NotificationPreferences, SavedItems, SavedKind } from './types'

/** Keys start with 'me' so signing out clears them in one go. */
const savedKey = (userId: string | undefined) => ['me', userId, 'saved'] as const
const workspaceKey = (userId: string | undefined) => ['me', userId, 'workspace'] as const

// Saved items -------------------------------------------------------------------------------

export function useSaved() {
  const { user } = useAuth()
  return useQuery({ queryKey: savedKey(user?.id), queryFn: listSaved, enabled: Boolean(user) })
}

interface Toggle {
  kind: SavedKind
  id: string
  name: string
  on: boolean
}

/** Save or remove something. Shows at once, and goes back if it fails. */
export function useToggleSaved() {
  const { user } = useAuth()
  const client = useQueryClient()
  const key = savedKey(user?.id)
  return useMutation({
    mutationFn: ({ kind, id, on }: Toggle) => setSaved(kind, id, on),
    onMutate: async ({ kind, id, name, on }: Toggle) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData<SavedItems>(key)
      if (before) {
        const others = before[kind].filter((i) => i.id !== id)
        // The slug arrives with the reload. Until then only the buttons need to know.
        const added = { id, savedAt: new Date().toISOString(), record: null }
        client.setQueryData<SavedItems>(key, {
          ...before,
          [kind]: on ? [added, ...others] : others,
        })
      }
      notify(
        on
          ? {
              text: `Saved ${name}`,
              link: { to: `${paths.dashboardSaved}?tab=${kind}`, label: 'View' },
            }
          : { text: `Removed ${name}` },
      )
      return { before }
    },
    onError: (error, _toggle, context) => {
      client.setQueryData(key, context?.before)
      notify({ text: error.message, tone: 'error' })
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: key }),
        // A saved programme or scholarship can have a deadline.
        client.invalidateQueries({ queryKey: workspaceKey(user?.id) }),
      ]),
  })
}

// Applications, dates and notifications -----------------------------------------------------------

function useWorkspaceQuery<T>(name: string, queryFn: () => Promise<T>) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...workspaceKey(user?.id), name],
    queryFn,
    enabled: Boolean(user),
    staleTime: 60_000,
  })
}

/**
 * Change something, then reload whatever of the workspace is on screen. A change counts
 * as done once the reload is in, unless `wait` is off.
 */
function useWorkspaceMutation<V, R>(mutationFn: (values: V) => Promise<R>, wait = true) {
  const { user } = useAuth()
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      const reload = client.invalidateQueries({ queryKey: workspaceKey(user?.id) })
      return wait ? reload : undefined
    },
  })
}

export const useApplications = () => useWorkspaceQuery('applications', listApplications)
export const useDates = () => useWorkspaceQuery('dates', listDates)
export const useOwnDates = () => useWorkspaceQuery('own-dates', listOwnDates)

export const useCreateApplication = () => useWorkspaceMutation(createApplication)
export const useUpdateApplication = () =>
  useWorkspaceMutation(({ id, change }: { id: string; change: ApplicationChange }) =>
    updateApplication(id, change),
  )
export const useDeleteApplication = () => useWorkspaceMutation(deleteApplication, false)

export const useAddDocuments = () =>
  useWorkspaceMutation(
    (v: {
      applicationId: string
      items: { title: string; dueOn: string | null }[]
      from: number
    }) => addDocuments(v.applicationId, v.items, v.from),
  )
export const useUpdateDocument = () =>
  useWorkspaceMutation((v: { id: string; change: Parameters<typeof updateDocument>[1] }) =>
    updateDocument(v.id, v.change),
  )
export const useDeleteDocument = () => useWorkspaceMutation(deleteDocument)

export const useSaveOwnDate = () => useWorkspaceMutation(saveOwnDate)
export const useDeleteOwnDate = () => useWorkspaceMutation(deleteOwnDate)

export function useNotifications() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...workspaceKey(user?.id), 'notifications'],
    queryFn: listNotifications,
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  })
}
export const useUnreadCount = () => useNotifications().data?.filter((n) => !n.read).length ?? 0

/** Mark as read, unread or removed. Shows at once. */
export function useMarkNotifications() {
  const { user } = useAuth()
  const client = useQueryClient()
  const key = [...workspaceKey(user?.id), 'notifications']
  return useMutation({
    mutationFn: (v: { ids: string[]; change: 'read' | 'unread' | 'dismissed' }) =>
      markNotifications(v.ids, v.change),
    onMutate: async ({ ids, change }) => {
      await client.cancelQueries({ queryKey: key })
      client.setQueryData<AppNotification[]>(key, (list) =>
        change === 'dismissed'
          ? list?.filter((n) => !ids.includes(n.id))
          : list?.map((n) => (ids.includes(n.id) ? { ...n, read: change === 'read' } : n)),
      )
    },
    onError: (error) => notify({ text: error.message, tone: 'error' }),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
}

export function usePreferences() {
  const query = useWorkspaceQuery('preferences', getPreferences)
  return { ...query, preferences: query.data ?? DEFAULT_PREFERENCES }
}

export function useSavePreferences() {
  const { user } = useAuth()
  return useWorkspaceMutation((p: NotificationPreferences) => savePreferences(p, user!.id))
}

export function useEmailsAvailable() {
  return useQuery({ queryKey: ['emails-available'], queryFn: emailsAvailable })
}
