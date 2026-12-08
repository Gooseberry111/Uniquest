import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { AppRole } from '@/features/authentication/auth-context'
import {
  ACTIVITY_PAGE_SIZE,
  deleteErrorReport,
  deleteLivingCost,
  getActivity,
  getEmailSetupStatus,
  getPlatformSettings,
  getQualityReport,
  getStaffActivity,
  listAccounts,
  listErrorReports,
  listLivingCosts,
  saveLivingCost,
  saveSetting,
  setAccessLevel,
  setErrorReportFixed,
  type LivingCostInput,
  type PlatformSettings,
  type SettingKey,
} from '@/services/platform-admin'

/** Under 'admin', so signing out clears them with the rest of the staff data. */
const keys = {
  accounts: (opts: object) => ['admin', 'accounts', opts] as const,
  staff: (days: number) => ['admin', 'staff', days] as const,
  activity: (opts: object) => ['admin', 'activity', opts] as const,
  quality: () => ['admin', 'quality'] as const,
  settings: () => ['admin', 'settings'] as const,
  emailStatus: () => ['admin', 'email-status'] as const,
  livingCosts: (countryId: string) => ['admin', 'living-costs', countryId] as const,
  errors: (status: string) => ['admin', 'errors', status] as const,
}

export function useAccounts(opts: { q: string; level: AppRole | ''; page: number }) {
  return useQuery({
    queryKey: keys.accounts(opts),
    queryFn: () => listAccounts(opts),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

export function useSetAccessLevel() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, level }: { userId: string; level: AppRole }) =>
      setAccessLevel(userId, level),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['admin', 'accounts'] }),
        client.invalidateQueries({ queryKey: ['admin', 'staff'] }),
        client.invalidateQueries({ queryKey: ['admin', 'overview'] }),
      ]),
  })
}

export function useStaffActivity(days: number) {
  return useQuery({
    queryKey: keys.staff(days),
    queryFn: () => getStaffActivity(days),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

export function useActivity(opts: { actor: string | null; table: string | null }) {
  return useInfiniteQuery({
    queryKey: keys.activity(opts),
    queryFn: ({ pageParam }) => getActivity({ ...opts, before: pageParam }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) =>
      last.length === ACTIVITY_PAGE_SIZE ? (last.at(-1)?.id ?? null) : null,
    staleTime: 0,
  })
}

export function useQualityReport() {
  return useQuery({ queryKey: keys.quality(), queryFn: getQualityReport, staleTime: 0 })
}

export function usePlatformSettings() {
  return useQuery({ queryKey: keys.settings(), queryFn: getPlatformSettings, staleTime: 0 })
}

export function useEmailSetupStatus() {
  return useQuery({ queryKey: keys.emailStatus(), queryFn: getEmailSetupStatus, staleTime: 0 })
}

export function useSaveSetting<K extends SettingKey>(key: K) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (value: PlatformSettings[K]) => saveSetting(key, value),
    // Matching and the assistant read these settings on the public side too.
    onSuccess: () => client.invalidateQueries(),
  })
}

export function useLivingCosts(countryId: string) {
  return useQuery({
    queryKey: keys.livingCosts(countryId),
    queryFn: () => listLivingCosts(countryId),
    enabled: Boolean(countryId),
    staleTime: 0,
  })
}

export function useSaveLivingCost() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string | null; values: LivingCostInput }) =>
      saveLivingCost(id, values),
    // Costs feed the calculator, comparison and matching.
    onSuccess: () => client.invalidateQueries(),
  })
}

export function useDeleteLivingCost() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: deleteLivingCost,
    onSuccess: () => client.invalidateQueries(),
  })
}

export function useErrorReports(status: 'open' | 'fixed') {
  return useQuery({
    queryKey: keys.errors(status),
    queryFn: () => listErrorReports(status),
    staleTime: 0,
  })
}

export function useSetErrorReportFixed() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, fixed }: { id: number; fixed: boolean }) => setErrorReportFixed(id, fixed),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'errors'] }),
  })
}

export function useDeleteErrorReport() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: deleteErrorReport,
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'errors'] }),
  })
}
