import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { loadOptions } from '@/services/admin'
import {
  createDraft,
  existingRecordKeys,
  exportRecords,
  sourceIdFor,
} from '@/services/platform-admin'
import {
  duplicateKey,
  importFields,
  recordsToCsv,
  sourceNameFor,
  type ImportRow,
  type Lookups,
} from './csv'
import { ENTITIES } from './entities'
import { adminKeys } from './queries'
import type { EntityKey, OptionSource } from './types'

const SOURCE_TYPE = {
  universities: 'university_website',
  programmes: 'university_website',
  scholarships: 'scholarship_provider',
} as const

function relationSources(entity: EntityKey): OptionSource[] {
  return [
    ...new Set(
      importFields(ENTITIES[entity]).flatMap((f) => (f.type === 'relation' ? [f.source] : [])),
    ),
  ]
}

/** The option lists a file's names are matched against. */
export function useLookups(entity: EntityKey): {
  lookups: Lookups
  ready: boolean
  error: Error | null
} {
  const sources = relationSources(entity)
  const results = useQueries({
    queries: sources.map((source) => ({
      queryKey: adminKeys.options(source),
      queryFn: () => loadOptions(source),
      staleTime: 60_000,
    })),
  })
  return {
    lookups: Object.fromEntries(sources.map((s, i) => [s, results[i]?.data ?? []])),
    ready: results.every((r) => r.isSuccess),
    error: results.find((r) => r.error)?.error ?? null,
  }
}

export function useExistingKeys(entity: EntityKey) {
  return useQuery({
    queryKey: ['admin', 'existing-keys', entity],
    queryFn: () => existingRecordKeys(entity, (r) => duplicateKey(ENTITIES[entity], r)),
    staleTime: 0,
  })
}

/** Every record of a kind as a CSV file, with names in place of ids. */
export async function buildExport(entity: EntityKey): Promise<string> {
  const sources = relationSources(entity)
  const [records, ...lists] = await Promise.all([
    exportRecords(entity),
    ...sources.map((s) => loadOptions(s)),
  ])
  const lookups: Lookups = Object.fromEntries(sources.map((s, i) => [s, lists[i] ?? []]))
  return recordsToCsv(ENTITIES[entity], records, lookups)
}

export interface ImportResult {
  created: number
  failed: { line: number; label: string; reason: string }[]
}

/** Create the rows as drafts, one after another. One refusal doesn't stop the rest. */
export function useImportRows(entity: EntityKey) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({
      rows,
      onProgress,
    }: {
      rows: readonly ImportRow[]
      onProgress: (done: number) => void
    }): Promise<ImportResult> => {
      const result: ImportResult = { created: 0, failed: [] }
      const sources = new Map<string, string>()
      for (const [i, row] of rows.entries()) {
        try {
          let sourceId = sources.get(row.source.url)
          if (!sourceId) {
            sourceId = await sourceIdFor(
              row.source.url,
              row.source.name || sourceNameFor(row.source.url),
              SOURCE_TYPE[entity],
            )
            sources.set(row.source.url, sourceId)
          }
          await createDraft(entity, { ...row.values, source_id: sourceId })
          result.created++
        } catch (e) {
          result.failed.push({
            line: row.line,
            label: row.label,
            reason: e instanceof Error ? e.message : 'Something went wrong.',
          })
        }
        onProgress(i + 1)
      }
      return result
    },
    onSettled: () => client.invalidateQueries({ queryKey: adminKeys.all }),
  })
}
