import {
  ArrowRight,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  ListTodo,
  MapPin,
} from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CompareButton } from '@/components/comparison/CompareButton'
import { VerificationBadge } from '@/components/data/VerificationBadge'
import { Flag } from '@/components/media/Flag'
import { SaveButton } from '@/components/data/SaveButton'
import { CompletionRing } from '@/components/student/CompletionRing'
import { TrackButton } from '@/components/workspace/TrackButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { EligibilityCheck, MatchResult, ScorePart } from '@/features/matching/types'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { formatDate } from '@/utils/format'
import { EligibilityBadge } from './EligibilityBadge'

const OUTCOME = {
  pass: { icon: CircleCheck, label: 'Met', className: 'text-success' },
  fail: { icon: CircleX, label: 'Not met', className: 'text-danger' },
  todo: { icon: ListTodo, label: 'To do', className: 'text-warning' },
  unknown: { icon: CircleDashed, label: 'Not known', className: 'text-ink-secondary' },
} as const

function Check({ check }: { check: EligibilityCheck }) {
  const { icon: Icon, label, className } = OUTCOME[check.outcome]
  return (
    <li className="flex gap-3">
      <Icon className={cn('mt-0.5 size-4.5 shrink-0', className)} aria-hidden="true" />
      <p className="text-sm text-ink">
        <span className="font-semibold">{check.label}</span>{' '}
        <span className={cn('text-xs font-medium', className)}>{label}</span>
        <span className="mt-0.5 block text-ink-secondary">{check.text}</span>
      </p>
    </li>
  )
}

function Part({ part }: { part: ScorePart }) {
  const percent = part.points === null ? 0 : Math.round(part.points * 100)
  return (
    <li>
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{part.label}</span>
        <span className="shrink-0 text-xs text-ink-secondary">
          {part.points === null
            ? 'Not counted'
            : `${part.unknown ? 'Unknown, counts half' : `${percent}%`} · weight ${part.weight}`}
        </span>
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-primary/12" aria-hidden="true">
        <div
          className={cn('h-full rounded-full', part.unknown ? 'bg-ink-muted/50' : 'bg-primary')}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1.5 text-sm text-ink-secondary">{part.text}</p>
    </li>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h4 className="text-sm font-bold text-ink">{title}</h4>
      <div className="mt-3">{children}</div>
    </div>
  )
}

const Notes = ({ items }: { items: readonly string[] }) => (
  <ul className="flex flex-col gap-2 text-sm text-ink-secondary">
    {items.map((t) => (
      <li key={t} className="flex gap-2.5">
        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/40" aria-hidden="true" />
        <span className="min-w-0 break-words">{t}</span>
      </li>
    ))}
  </ul>
)

/** One recommendation: what it is, how it fits, and the reasons behind both judgements. */
export function MatchCard({
  result,
  note,
  compact = false,
}: {
  result: MatchResult
  /** Small remark, e.g. what changed since the search was saved. */
  note?: string
  compact?: boolean
}) {
  const { candidate: c, score, eligibility, finance } = result
  const [open, setOpen] = useState(false)
  const id = useId()
  // A score from one or two answers says little, so say what it rests on.
  const counted = result.parts.filter((p) => p.points !== null)
  const basis =
    score !== null && counted.length < 3
      ? `The match only looks at ${counted.map((p) => p.label.toLowerCase()).join(' and ')}. Answer more questions for a fuller picture.`
      : null
  const missing = result.missing.filter(
    (m) => !eligibility.checks.some((x) => x.text === m) && !result.parts.some((p) => p.text === m),
  )

  return (
    <article
      aria-labelledby={`${id}-title`}
      className="h-full min-w-0 rounded-[1.25rem] border border-line bg-white shadow-soft"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4 sm:gap-5">
          <div className="min-w-0 flex-1">
            <h3
              id={`${id}-title`}
              className="text-[1.0625rem] leading-snug font-semibold tracking-tight text-ink sm:text-lg"
            >
              <Link
                to={paths.programme(c.slug)}
                className="hover:text-primary hover:underline hover:underline-offset-4"
              >
                {c.title}
              </Link>
            </h3>
            <p className="mt-1 text-sm">
              <Link
                to={paths.university(c.university.slug)}
                className="font-medium text-ink/80 hover:text-primary hover:underline"
              >
                {c.university.name}
              </Link>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-secondary">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {[c.cityName, c.country.name].filter(Boolean).join(', ')}
              <Flag iso2={c.country.iso2} className="h-3" />
            </p>
          </div>
          <div className="flex shrink-0 items-end gap-3 max-sm:flex-col-reverse sm:items-start">
            <SaveButton kind="programmes" id={c.id} itemName={c.title} className="size-9" />
            {score !== null && (
              <div className="flex flex-col items-center gap-1">
                <CompletionRing percent={score} size={62} label={`${score}% preference match`} />
                <span className="text-xs font-medium text-ink-secondary" aria-hidden="true">
                  Match
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <EligibilityBadge status={eligibility.status} />
          {finance.withinBudget && (
            <Badge variant="brand" size="md">
              Within budget
            </Badge>
          )}
          {note && (
            <Badge variant="info" size="md">
              {note}
            </Badge>
          )}
        </div>

        {!compact && <p className="mt-4 text-sm text-ink">{finance.text}</p>}
        {basis && (
          <p className={cn('text-sm text-ink-secondary', compact ? 'mt-4' : 'mt-2')}>{basis}</p>
        )}
        {result.concerns[0] && (
          <p
            className={cn(
              'flex gap-2 text-sm text-ink-secondary',
              compact && !basis ? 'mt-4' : 'mt-2',
            )}
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            {result.concerns[0]}
          </p>
        )}

        {!compact && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={open}
              aria-controls={`${id}-why`}
              onClick={() => setOpen(!open)}
            >
              {open ? 'Hide the reasons' : 'Why this result'}
              <ChevronDown
                className={cn('transition-transform', open && 'rotate-180')}
                aria-hidden="true"
              />
            </Button>
            {result.nextDeadline && (
              <span className="text-sm text-ink-secondary">
                Apply by {formatDate(result.nextDeadline)}
              </span>
            )}
          </div>
        )}
      </div>

      {open && (
        <div
          id={`${id}-why`}
          className="grid grid-cols-1 gap-x-10 gap-y-8 rounded-b-[1.25rem] border-t border-line bg-surface p-5 sm:p-6 md:grid-cols-2"
        >
          <Block title="Entry requirements on record">
            <ul className="flex flex-col gap-4">
              {eligibility.checks.map((x) => (
                <Check key={`${x.key}-${x.text}`} check={x} />
              ))}
            </ul>
          </Block>
          <Block title={score === null ? 'Your preferences' : `How ${score}% is worked out`}>
            <ul className="flex flex-col gap-4">
              {result.parts.map((p) => (
                <Part key={p.key} part={p} />
              ))}
            </ul>
          </Block>
          {result.concerns.length > 0 && (
            <Block title="Things to think about">
              <Notes items={result.concerns} />
            </Block>
          )}
          {missing.length > 0 && (
            <Block title="What we don’t know">
              <Notes items={missing} />
            </Block>
          )}
          {c.scholarships.length > 0 && (
            <Block title="Open scholarships on record">
              <ul className="flex flex-col gap-2 text-sm">
                {c.scholarships.map((s) => (
                  <li key={s.slug}>
                    <Link
                      to={paths.scholarship(s.slug)}
                      className="font-semibold text-primary hover:underline"
                    >
                      {s.name}
                    </Link>
                    <span className="text-ink-secondary">
                      {' '}
                      {s.funding === 'full' ? 'Full funding' : 'Partial funding'}
                      {s.deadline && `, apply by ${formatDate(s.deadline)}`}
                      {!s.nationalityKnown && '. Check that your nationality is accepted.'}
                    </span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <Button asChild size="sm">
              <Link to={paths.programme(c.slug)}>
                View programme
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to={paths.university(c.university.slug)}>View university</Link>
            </Button>
            <CompareButton
              kind="programmes"
              slug={c.slug}
              name={c.title}
              variant="full"
              className="h-9 px-3.5"
            />
            <TrackButton programmeId={c.id} slug={c.slug} className="h-9 px-3.5" />
            <VerificationBadge verification={c.verification} />
          </div>
        </div>
      )}
    </article>
  )
}
