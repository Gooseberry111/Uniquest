import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getAdminOverview,
  getRecord,
  getRecordHistory,
  getVerificationQueue,
  listChildren,
  listJunction,
  listRecords,
  loadOptions,
  transitionRecord,
  type QueueItem,
} from '@/services/admin'
import type { VerificationStatus } from '@/types/catalog'
import type { EntityKey, OptionSource } from './types'

/** All admin cache keys start with 'admin' so signing out clears them in one go. */
export const adminKeys = {
  all: ['admin'] as const,
  overview: () => ['admin', 'overview'] as const,
  list: (entity: EntityKey, opts: object) => ['admin', entity, 'list', opts] as const,
  record: (entity: EntityKey, id: string) => ['admin', entity, 'record', id] as const,
  history: (entity: EntityKey, id: string) => ['admin', entity, 'history', id] as const,
  children: (table: string, parentId: string) => ['admin', 'children', table, parentId] as const,
  junction: (table: string, parentId: string) => ['admin', 'junction', table, parentId] as const,
  options: (source: OptionSource) => ['admin', 'options', source] as const,
  queue: () => ['admin', 'queue'] as const,
}

const fresh = { staleTime: 0 } as const

export function useAdminOverview() {
  return useQuery({ queryKey: adminKeys.overview(), queryFn: getAdminOverview, ...fresh })
}

export function useRecordList(
  entity: EntityKey,
  opts: { q: string; status: VerificationStatus | 'all'; page: number },
) {
  return useQuery({
    queryKey: adminKeys.list(entity, opts),
    queryFn: () => listRecords(entity, opts),
    placeholderData: keepPreviousData,
    ...fresh,
  })
}

export function useRecord(entity: EntityKey, id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.record(entity, id ?? 'new'),
    queryFn: () => getRecord(entity, id!),
    enabled: Boolean(id),
    ...fresh,
  })
}

export function useRecordHistory(entity: EntityKey, id: string) {
  return useQuery({
    queryKey: adminKeys.history(entity, id),
    queryFn: () => getRecordHistory(entity, id),
    ...fresh,
  })
}

export function useChildren(table: string, foreignKey: string, parentId: string, orderBy?: string) {
  return useQuery({
    queryKey: adminKeys.children(table, parentId),
    queryFn: () => listChildren(table, foreignKey, parentId, orderBy),
    ...fresh,
  })
}

export function useJunction(table: string, foreignKey: string, valueKey: string, parentId: string) {
  return useQuery({
    queryKey: adminKeys.junction(table, parentId),
    queryFn: () => listJunction(table, foreignKey, valueKey, parentId),
    ...fresh,
  })
}

export function useOptions(source: OptionSource, enabled = true) {
  return useQuery({
    queryKey: adminKeys.options(source),
    queryFn: () => loadOptions(source),
    staleTime: 60_000,
    enabled,
  })
}

export function useVerificationQueue() {
  return useQuery({ queryKey: adminKeys.queue(), queryFn: getVerificationQueue, ...fresh })
}

export function useTransition(entity: EntityKey, id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ to, notes }: { to: VerificationStatus; notes?: string }) =>
      transitionRecord(entity, id, to, notes),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: adminKeys.all }),
        // Publishing or unpublishing changes the public pages too.
        client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'admin' }),
      ]),
  })
}

export interface BulkResult {
  published: number
  failed: { label: string; reason: string }[]
}

/** Verify records one after another. One that is refused doesn't stop the rest. */
export function useBulkVerify() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({
      items,
      onProgress,
    }: {
      items: readonly QueueItem[]
      onProgress: (done: number) => void
    }): Promise<BulkResult> => {
      const result: BulkResult = { published: 0, failed: [] }
      for (const [i, item] of items.entries()) {
        try {
          await transitionRecord(item.entity, item.id, 'verified')
          result.published++
        } catch (e) {
          const reason = e instanceof Error ? e.message : 'Something went wrong.'
          result.failed.push({ label: item.label, reason })
        }
        onProgress(i + 1)
      }
      return result
    },
    // Publishing changes the public pages too.
    onSuccess: () => client.invalidateQueries(),
  })
}
