import { ArrowRight, SendHorizontal } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { EXAMPLES, respond, type AssistantReply } from '@/features/assistant/respond'
import type { AssistantSettings } from '@/features/assistant/settings'
import { useReferences } from '@/features/matching/queries'
import type { MatchCriteria } from '@/features/matching/types'
import { askAssistant, AssistantError } from '@/services/assistant'
import { pluralize } from '@/utils/format'
import { AssistantBlockView } from './AssistantBlocks'

const MAX_LENGTH = 600

interface Turn {
  id: number
  question: string
  reply?: AssistantReply
  error?: string
}

function Thinking() {
  return (
    <p className="flex items-center gap-1.5 py-2" role="status">
      <span className="sr-only">Looking</span>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-primary/50"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </p>
  )
}

/**
 * A chat that fills in the search for you. The assistant only works out what was
 * meant; every result shown comes from the database.
 */
export function AssistantChat({
  answers,
  onOpenMatches,
}: {
  answers: MatchCriteria
  onOpenMatches: (criteria: MatchCriteria) => void
}) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  /** Everything understood so far, so "what about Canada?" builds on it. */
  const settings = useRef<AssistantSettings | null>(null)
  const refs = useReferences()
  const latest = useRef<HTMLLIElement>(null)
  const inputId = useId()

  useEffect(() => {
    if (turns.length) latest.current?.scrollIntoView({ block: 'start' })
  }, [turns.length])

  async function send(message: string) {
    const question = message.trim()
    if (!question || busy || !refs) return
    const id = turns.length
    const earlier = turns.filter((t) => !t.error).map((t) => t.question)
    setTurns((all) => [...all, { id, question }])
    setText('')
    setBusy(true)
    const finish = (result: Partial<Turn>) =>
      setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...result } : t)))
    try {
      const answer = await askAssistant({
        message: question,
        earlier: earlier.slice(-4),
        settings: settings.current,
      })
      settings.current = answer.settings
      setRemaining(answer.remaining)
      finish({ reply: await respond(answer.settings, answers, refs) })
    } catch (e) {
      finish({ error: e instanceof Error ? e.message : 'Something went wrong. Please try again.' })
      // Give the message back so it can be sent again.
      if (!(e instanceof AssistantError && e.code === 'daily_limit')) setText(question)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {turns.length === 0 && (
        <section aria-labelledby={`${inputId}-examples`}>
          <h2 id={`${inputId}-examples`} className="text-lg font-bold tracking-tight text-ink">
            Try one of these
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <button
                  type="button"
                  disabled={!refs}
                  onClick={() => void send(example)}
                  className="h-full w-full rounded-2xl border border-line bg-white px-4 py-3.5 text-left text-sm font-medium text-ink shadow-soft transition-colors hover:border-primary/30 hover:bg-lavender-soft"
                >
                  {example}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {turns.length > 0 && (
        <ol className="flex flex-col gap-8" aria-live="polite" aria-label="Conversation">
          {turns.map((t, i) => {
            const isLast = i === turns.length - 1
            return (
              <li
                key={t.id}
                ref={isLast ? latest : undefined}
                className="flex min-w-0 scroll-mt-28 flex-col gap-4"
              >
                <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[0.9375rem] break-words text-white">
                  <span className="sr-only">You: </span>
                  {t.question}
                </p>
                {t.error && (
                  <p
                    role="alert"
                    className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
                  >
                    {t.error}
                  </p>
                )}
                {!t.reply && !t.error && <Thinking />}
                {t.reply && (
                  <>
                    <p className="max-w-2xl leading-relaxed text-ink">{t.reply.text}</p>
                    {t.reply.options && isLast && (
                      <div className="flex flex-wrap gap-2">
                        {t.reply.options.map((o) => (
                          <button
                            key={o}
                            type="button"
                            disabled={busy}
                            onClick={() => void send(o)}
                            className="min-h-9 rounded-2xl border border-primary/25 bg-white px-3.5 py-1.5 text-left text-sm font-medium text-primary transition-colors hover:border-primary/60 hover:bg-lavender-soft disabled:opacity-50"
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                    )}
                    {t.reply.block && (
                      <AssistantBlockView block={t.reply.block} onOpenMatches={onOpenMatches} />
                    )}
                    {t.reply.link && (
                      <Link
                        to={t.reply.link.to}
                        className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary hover:underline"
                      >
                        {t.reply.link.label}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    )}
                  </>
                )}
              </li>
            )
          })}
        </ol>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
        className="flex items-end gap-2 rounded-[1.5rem] border border-line bg-white p-3 shadow-lift focus-within:border-primary sm:p-4"
      >
        <label htmlFor={inputId} className="sr-only">
          Your message
        </label>
        <textarea
          id={inputId}
          rows={2}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void send(text)
            }
          }}
          placeholder="What do you want to study, and where?"
          className="min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-base text-ink outline-none placeholder:text-ink-muted"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          loading={busy}
          disabled={!text.trim() || !refs}
        >
          {!busy && <SendHorizontal aria-hidden="true" />}
        </Button>
      </form>

      <p className="text-xs leading-relaxed text-ink-secondary">
        Your messages go to OpenAI, which works out what you mean. Don’t include your name or
        contact details. Your profile isn’t sent, and Uniquest doesn’t keep the chat. Results come
        only from Uniquest’s records.
        {remaining !== null && ` ${pluralize(remaining, 'message')} left today.`}
      </p>
    </div>
  )
}
