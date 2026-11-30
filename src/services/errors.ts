import { SupabaseNotConfiguredError } from '@/lib/supabase'

export type CatalogErrorKind = 'not_configured' | 'not_set_up' | 'network' | 'unknown'

/** A user-presentable data error. Raw database messages are never shown. */
export class CatalogError extends Error {
  readonly kind: CatalogErrorKind

  constructor(kind: CatalogErrorKind, cause?: unknown) {
    super(MESSAGES[kind], { cause })
    this.name = 'CatalogError'
    this.kind = kind
  }
}

const MESSAGES: Record<CatalogErrorKind, string> = {
  not_configured: 'The Uniquest database connection has not been configured yet.',
  not_set_up: 'The Uniquest catalogue has not been set up in the database yet.',
  network: 'We couldn’t reach Uniquest’s servers. Check your connection and try again.',
  unknown: 'Something went wrong while loading this information. Please try again.',
}

// PostgREST / Postgres codes meaning "the table or function doesn't exist".
const MISSING_SCHEMA_CODES = new Set(['PGRST202', 'PGRST205', '42P01', '42883'])

interface PostgrestLikeError {
  code?: string
  message?: string
}

export function toCatalogError(error: unknown): CatalogError {
  if (error instanceof CatalogError) return error
  if (error instanceof SupabaseNotConfiguredError) return new CatalogError('not_configured', error)
  const pg = error as PostgrestLikeError | null
  if (pg?.code && MISSING_SCHEMA_CODES.has(pg.code)) return new CatalogError('not_set_up', error)
  if (error instanceof TypeError || /fetch|network/i.test(pg?.message ?? ''))
    return new CatalogError('network', error)
  return new CatalogError('unknown', error)
}
