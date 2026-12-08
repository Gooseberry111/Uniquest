import { Search, UserRoundX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { AdminPageHeader, RoleOnly } from '@/components/admin/AdminPage'
import { ACCESS_DESCRIPTION, ACCESS_LABEL } from '@/features/admin/labels'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Badge } from '@/components/ui/badge'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { NativeSelect } from '@/components/ui/native-select'
import { Pagination } from '@/components/ui/pagination'
import { useAccounts, useSetAccessLevel } from '@/features/admin/platform-queries'
import { useAuth, type AppRole } from '@/features/authentication/auth-context'
import { notify } from '@/lib/notice'
import { cn } from '@/lib/utils'
import { ACCOUNTS_PAGE_SIZE, type Account } from '@/services/platform-admin'
import { formatDate, formatNumber, pluralize } from '@/utils/format'

const LEVELS: AppRole[] = ['student', 'editor', 'reviewer', 'admin']
const isLevel = (v: string | null): v is AppRole => LEVELS.includes(v as AppRole)

const initials = (a: Account) =>
  (a.name ?? a.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

function AccessSelect({ account, self }: { account: Account; self: boolean }) {
  const change = useSetAccessLevel()
  // Shows the choice at once, until the saved list has been reloaded.
  const [chosen, setChosen] = useState<AppRole | null>(null)
  const who = account.name ?? account.email
  if (self)
    return (
      <p className="text-sm text-ink-secondary">
        <span className="font-semibold text-ink">{ACCESS_LABEL[account.access]}</span> · you
      </p>
    )
  return (
    <NativeSelect
      aria-label={`Access for ${account.email}`}
      value={chosen ?? account.access}
      disabled={change.isPending}
      wrapperClassName="w-full sm:w-48"
      className={cn(
        'h-10 text-sm font-semibold',
        (chosen ?? account.access) !== 'student' && 'border-primary/25 bg-lavender text-primary',
      )}
      onChange={(e) => {
        const level = e.target.value as AppRole
        const question =
          level === 'admin'
            ? `Give ${who} full administrator access? They will be able to change anyone’s access and every setting.`
            : `Change ${who}’s access to ${ACCESS_LABEL[level]}?`
        if (!window.confirm(question)) {
          e.target.value = account.access
          return
        }
        setChosen(level)
        change.mutate(
          { userId: account.id, level },
          {
            onSuccess: () =>
              notify({ text: `${who} now has ${ACCESS_LABEL[level]} access.`, tone: 'success' }),
            onError: (error) => notify({ text: error.message, tone: 'error' }),
            onSettled: () => setChosen(null),
          },
        )
      }}
    >
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          {ACCESS_LABEL[l]}
        </option>
      ))}
    </NativeSelect>
  )
}

function AccountRow({ account: a, self }: { account: Account; self: boolean }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-lavender text-sm font-bold text-primary"
        >
          {initials(a)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{a.name ?? 'No name given'}</p>
          <p className="truncate text-sm text-ink-secondary">{a.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary sm:w-56 sm:flex-col sm:items-start sm:gap-0.5">
        <span>Joined {formatDate(a.joinedAt) ?? 'date unknown'}</span>
        <span>
          {a.lastSignInAt ? `Last login ${formatDate(a.lastSignInAt)}` : 'Has not logged in yet'}
        </span>
        {!a.confirmed && (
          <Badge variant="warning" size="sm">
            Email not confirmed
          </Badge>
        )}
      </div>
      <AccessSelect account={a} self={self} />
    </li>
  )
}

function Accounts() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const level = isLevel(params.get('level')) ? (params.get('level') as AppRole) : ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [search, setSearch] = useState(q)
  const { data, isPending, error, refetch, isPlaceholderData } = useAccounts({ q, level, page })

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() === q) return
      const next = new URLSearchParams(params)
      if (search.trim()) next.set('q', search.trim())
      else next.delete('q')
      next.delete('page')
      setParams(next, { replace: true })
    }, 300)
    return () => clearTimeout(t)
  }, [search, q, params, setParams])

  const pageCount = Math.ceil((data?.total ?? 0) / ACCOUNTS_PAGE_SIZE)

  return (
    <>
      <div className="grid grid-cols-1 gap-3 rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:grid-cols-[1fr_14rem]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            maxLength={100}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search accounts"
            className="h-11 w-full rounded-xl border border-line bg-white pr-4 pl-10 text-sm focus:border-primary focus:ring-4 focus:ring-primary/12 focus:outline-none"
          />
        </div>
        <NativeSelect
          aria-label="Access level"
          value={level}
          onChange={(e) => set('level', e.target.value)}
        >
          <option value="">Every access level</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {ACCESS_LABEL[l]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {isPending ? (
        <Skeleton className="h-96 rounded-[1.25rem]" />
      ) : error ? (
        <DataErrorState error={error} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={UserRoundX}
          titleAs="h2"
          title={q || level ? 'No accounts match' : 'No accounts yet'}
          description={q || level ? 'Try another name, email or access level.' : undefined}
          className="bg-white"
        />
      ) : (
        <>
          <p role="status" className="text-sm text-ink-secondary">
            {pluralize(data.total, 'account')}
            {data.total > ACCOUNTS_PAGE_SIZE &&
              `, showing ${formatNumber((page - 1) * ACCOUNTS_PAGE_SIZE + 1)} to ${formatNumber(
                Math.min(page * ACCOUNTS_PAGE_SIZE, data.total),
              )}`}
          </p>
          <ul
            aria-label="Accounts"
            className={cn(
              'divide-y divide-line overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-soft transition-opacity',
              isPlaceholderData && 'opacity-60',
            )}
          >
            {data.items.map((a) => (
              <AccountRow key={a.id} account={a} self={a.id === user?.id} />
            ))}
          </ul>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={(p) => set('page', String(p))}
            className="self-center"
          />
        </>
      )}
    </>
  )
}

export default function UsersPage() {
  return (
    <RoleOnly role="admin" title="Users">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <title>Users | Uniquest admin</title>
        <AdminPageHeader
          eyebrow="Platform"
          title="Users"
          description="Everyone with an account. Give staff the access their work needs, and no more."
        />
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {LEVELS.map((l) => (
            <div key={l} className="rounded-2xl border border-line bg-white px-4 py-3">
              <dt className="text-sm font-semibold text-ink">{ACCESS_LABEL[l]}</dt>
              <dd className="mt-0.5 text-xs text-ink-secondary">{ACCESS_DESCRIPTION[l]}</dd>
            </div>
          ))}
        </dl>
        <Accounts />
      </div>
    </RoleOnly>
  )
}
