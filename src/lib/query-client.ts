import { QueryClient } from '@tanstack/react-query'
import { CatalogError } from '@/services/errors'

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Catalogue data changes slowly; avoid refetching on every visit.
        staleTime: 5 * 60_000,
        gcTime: 30 * 60_000,
        refetchOnWindowFocus: false,
        // Configuration problems will not fix themselves; only retry transient ones.
        retry: (failureCount, error) =>
          failureCount < 2 &&
          !(
            error instanceof CatalogError &&
            (error.kind === 'not_configured' || error.kind === 'not_set_up')
          ),
      },
    },
  })
}
