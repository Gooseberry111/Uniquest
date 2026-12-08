import {
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  FileUp,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AdminPageHeader, Panel } from '@/components/admin/AdminPage'
import { DataErrorState } from '@/components/discovery/ResultStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { NativeSelect } from '@/components/ui/native-select'
import {
  importFields,
  MAX_IMPORT_ROWS,
  parseCsv,
  planImport,
  SOURCE_NAME,
  SOURCE_URL,
  toCsv,
  type ImportPlan,
  type ImportRow,
} from '@/features/admin/csv'
import { ENTITIES } from '@/features/admin/entities'
import { useExistingKeys, useImportRows, useLookups } from '@/features/admin/import-export'
import type { EntityKey } from '@/features/admin/types'
import { downloadText } from '@/lib/download'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { formatNumber, pluralize } from '@/utils/format'

const KINDS: EntityKey[] = ['universities', 'programmes', 'scholarships']
const LIST_PATH = {
  universities: paths.adminUniversities,
  programmes: paths.adminProgrammes,
  scholarships: paths.adminScholarships,
}
const MAX_BYTES = 2_000_000

const title = (s: string) => s[0]!.toUpperCase() + s.slice(1)

function Template({ entity }: { entity: EntityKey }) {
  const fields = importFields(ENTITIES[entity])
  const required = fields.filter((f) => f.required && f.type !== 'slug').map((f) => f.label)
  return (
    <Panel
      id="template"
      title="1. Fill in the template"
      description="One row per record, using the same names as the editing form."
      icon={FileSpreadsheet}
      actions={
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadText(
              `uniquest-${entity}-template.csv`,
              toCsv([[...fields.map((f) => f.label), SOURCE_URL, SOURCE_NAME]]),
            )
          }
        >
          <Download aria-hidden="true" />
          Template
        </Button>
      }
    >
      <ul className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm text-ink-secondary md:grid-cols-2">
        <li>
          <span className="font-semibold text-ink">Required:</span> {required.join(', ')} and{' '}
          {SOURCE_URL}.
        </li>
        <li>
          Countries, cities, universities and degrees by their name, exactly as they appear on
          Uniquest.
        </li>
        <li>Switches as yes or no. Lists, such as languages, separated by semicolons.</li>
        <li>
          The URL slug is made from the name when left empty. An export from this site can be edited
          and imported again.
        </li>
        <li>
          Up to {MAX_IMPORT_ROWS} rows a file.{' '}
          {entity === 'programmes'
            ? 'Fees, intakes and requirements are added on each programme afterwards.'
            : entity === 'scholarships'
              ? 'Degree levels, subjects and nationalities are added on each scholarship afterwards.'
              : 'Campuses and faculties are added on each university afterwards.'}
        </li>
        <li>
          Every row becomes a <span className="font-semibold text-ink">draft</span>. Nothing is
          published until a reviewer verifies it.
        </li>
      </ul>
    </Panel>
  )
}

function RowLine({ row }: { row: ImportRow }) {
  const state = row.errors.length ? 'error' : row.duplicate ? 'duplicate' : 'ready'
  return (
    <li className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-16 shrink-0 text-xs text-ink-secondary">Line {row.line}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold break-words text-ink">{row.label}</p>
        {row.errors.length > 0 && (
          <ul className="mt-1 flex flex-col gap-0.5 text-xs text-danger">
            {row.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {state === 'duplicate' && (
          <p className="mt-1 text-xs text-ink-secondary">
            Already on Uniquest, or earlier in this file. It will be left out.
          </p>
        )}
      </div>
      <Badge
        size="sm"
        variant={state === 'ready' ? 'success' : state === 'duplicate' ? 'neutral' : 'danger'}
        className="self-start"
      >
        {state === 'ready' ? 'Ready' : state === 'duplicate' ? 'Duplicate' : 'Needs fixing'}
      </Badge>
    </li>
  )
}

function Preview({
  entity,
  plan,
  fileName,
  onReset,
}: {
  entity: EntityKey
  plan: ImportPlan
  fileName: string
  onReset: () => void
}) {
  const run = useImportRows(entity)
  const [done, setDone] = useState(0)
  const ready = plan.rows.filter((r) => !r.errors.length && !r.duplicate)
  const broken = plan.rows.filter((r) => r.errors.length)
  const duplicates = plan.rows.filter((r) => !r.errors.length && r.duplicate)
  const config = ENTITIES[entity]
  const [filter, setFilter] = useState<'all' | 'error'>(broken.length ? 'error' : 'all')
  const shown = filter === 'error' ? broken : plan.rows

  if (run.data)
    return (
      <Panel
        id="result"
        title="Import finished"
        description={fileName}
        icon={run.data.failed.length ? CircleAlert : CircleCheck}
      >
        <p className="text-ink" role="status">
          {pluralize(run.data.created, `draft ${config.singular}`, `draft ${config.plural}`)}{' '}
          created.
          {run.data.failed.length > 0 && ` ${formatNumber(run.data.failed.length)} refused.`}
        </p>
        {run.data.failed.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {run.data.failed.map((f) => (
              <li key={f.line}>
                Line {f.line}, {f.label}: {f.reason}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild>
            <Link to={`${LIST_PATH[entity]}?status=draft`}>Review the drafts</Link>
          </Button>
          <Button variant="outline" onClick={onReset}>
            Import another file
          </Button>
        </div>
      </Panel>
    )

  return (
    <Panel
      id="preview"
      title="3. Check and import"
      description={fileName}
      icon={FileUp}
      actions={
        <Button size="sm" variant="ghost" onClick={onReset} disabled={run.isPending}>
          <RotateCcw aria-hidden="true" />
          Choose another file
        </Button>
      }
    >
      {plan.problems.length ? (
        <div role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          <p className="font-semibold">This file can’t be imported yet.</p>
          <ul className="mt-1 list-disc pl-5">
            {plan.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {(
              [
                ['Ready', ready.length, 'text-success'],
                ['Need fixing', broken.length, broken.length ? 'text-danger' : 'text-ink'],
                ['Duplicates', duplicates.length, 'text-ink'],
              ] as const
            ).map(([label, n, tone]) => (
              <div key={label} className="rounded-2xl bg-surface px-4 py-3">
                <dt className="text-xs text-ink-secondary">{label}</dt>
                <dd className={cn('text-xl font-bold tracking-tight', tone)}>{formatNumber(n)}</dd>
              </div>
            ))}
          </dl>
          {plan.ignored.length > 0 && (
            <p className="mt-3 text-sm text-ink-secondary">
              Columns left out because they aren’t recognised: {plan.ignored.join(', ')}.
            </p>
          )}
          {broken.length > 0 && (
            <div role="tablist" aria-label="Rows to show" className="mt-4 flex gap-1.5">
              {(['error', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'h-9 rounded-full px-3.5 text-sm font-medium transition-colors',
                    filter === f
                      ? 'bg-primary text-white'
                      : 'bg-surface text-ink-secondary hover:bg-lavender hover:text-primary',
                  )}
                >
                  {f === 'error' ? 'Needs fixing' : 'Every row'}
                </button>
              ))}
            </div>
          )}
          <ul
            aria-label="Rows in the file"
            className="mt-2 max-h-[28rem] divide-y divide-line overflow-y-auto"
          >
            {shown.map((row) => (
              <RowLine key={row.line} row={row} />
            ))}
          </ul>
          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
            {broken.length > 0 && ready.length > 0 && (
              <p className="text-sm text-ink-secondary">
                Rows that need fixing are left out. Fix them in the file and import it again; rows
                already imported are then found as duplicates.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabled={!ready.length}
                loading={run.isPending}
                onClick={() => run.mutate({ rows: ready, onProgress: setDone })}
              >
                <Upload aria-hidden="true" />
                {ready.length
                  ? `Import ${pluralize(ready.length, `draft ${config.singular}`, `draft ${config.plural}`)}`
                  : 'Nothing to import'}
              </Button>
              {run.isPending && (
                <span role="status" className="text-sm text-ink-secondary">
                  {done} of {ready.length}
                </span>
              )}
            </div>
            {run.error && (
              <p role="alert" className="text-sm font-medium text-danger">
                {run.error.message}
              </p>
            )}
          </div>
        </>
      )}
    </Panel>
  )
}

function Importer({ entity }: { entity: EntityKey }) {
  const inputId = useId()
  const { lookups, ready, error } = useLookups(entity)
  const existing = useExistingKeys(entity)
  const [file, setFile] = useState<{ name: string; plan: ImportPlan } | null>(null)
  const [readError, setReadError] = useState<string | null>(null)

  if (error || existing.error)
    return (
      <DataErrorState error={error ?? existing.error} onRetry={() => void existing.refetch()} />
    )
  if (!ready || existing.isPending) return <Skeleton className="h-48 rounded-[1.25rem]" />

  if (file)
    return (
      <Preview
        entity={entity}
        plan={file.plan}
        fileName={file.name}
        onReset={() => {
          setFile(null)
          void existing.refetch()
        }}
      />
    )

  return (
    <Panel
      id="upload"
      title="2. Choose the file"
      description="CSV, saved as UTF-8 from Excel, Numbers or Google Sheets."
      icon={FileUp}
    >
      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-lavender-soft/40"
      >
        <FileUp className="size-7 text-primary" aria-hidden="true" />
        <span className="font-semibold text-ink">Choose a CSV file</span>
        <span className="text-sm text-ink-secondary">
          Nothing is saved until you have checked the rows.
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        accept=".csv,text/csv"
        aria-label={`CSV file of ${entity}`}
        className="sr-only"
        onChange={async (e) => {
          const chosen = e.target.files?.[0]
          e.target.value = ''
          if (!chosen) return
          if (chosen.size > MAX_BYTES) {
            setReadError('This file is larger than 2 MB. Split it into smaller files.')
            return
          }
          try {
            const text = await chosen.text()
            setReadError(null)
            setFile({
              name: chosen.name,
              plan: planImport(ENTITIES[entity], parseCsv(text), lookups, existing.data),
            })
          } catch {
            setReadError('This file couldn’t be read. Save it as CSV and try again.')
          }
        }}
      />
      {readError && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {readError}
        </p>
      )}
    </Panel>
  )
}

export default function ImportPage() {
  const [params, setParams] = useSearchParams()
  const entity = KINDS.find((k) => k === params.get('kind')) ?? 'universities'
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <title>Import | Uniquest admin</title>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Import from CSV"
        description="Add many records at once from a spreadsheet. They arrive as drafts and go through review like any other."
      />
      <div className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
        <NativeSelect
          aria-label="What to import"
          value={entity}
          onChange={(e) => setParams({ kind: e.target.value }, { replace: true })}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {title(k)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Template entity={entity} />
      <Importer key={entity} entity={entity} />
    </div>
  )
}
