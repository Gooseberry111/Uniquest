import { getSupabase } from '@/lib/supabase'
import { settingsSchema, type AssistantSettings } from '@/features/assistant/settings'

/**
 * Asks the Edge Function what a message means. Only the messages and the settings
 * found so far are sent. The saved profile never leaves Uniquest.
 */

const MESSAGES: Record<string, string> = {
  off: 'The assistant is switched off at the moment. The guided questions work without it.',
  too_fast: 'That was quick. Wait a minute, then try again.',
  daily_limit:
    'You’ve reached today’s limit for the assistant. The guided questions have no limit.',
  busy: 'The assistant has reached its limit for today. The guided questions still work.',
  signed_out: 'Your session has ended. Log in again to continue.',
}
const UNAVAILABLE = 'The assistant didn’t answer. Try again, or use the guided questions.'

export class AssistantError extends Error {
  readonly code: string
  constructor(code: string, cause?: unknown) {
    super(MESSAGES[code] ?? UNAVAILABLE, { cause })
    this.name = 'AssistantError'
    this.code = code
  }
}

export interface AssistantAnswer {
  settings: AssistantSettings
  /** Messages left today. */
  remaining: number
}

export async function askAssistant(input: {
  message: string
  earlier: string[]
  settings: AssistantSettings | null
}): Promise<AssistantAnswer> {
  let result: { data: unknown; error: unknown }
  try {
    const db = await getSupabase()
    result = await db.functions.invoke('assistant', { body: input })
  } catch (error) {
    throw new AssistantError('unavailable', error)
  }
  if (result.error) {
    const response = (result.error as { context?: unknown }).context
    const body =
      response instanceof Response
        ? ((await response.json().catch(() => null)) as { error?: string } | null)
        : null
    throw new AssistantError(body?.error ?? 'unavailable', result.error)
  }
  const { settings, remaining } = (result.data ?? {}) as Record<string, unknown>
  const parsed = settingsSchema.safeParse(settings)
  if (!parsed.success) throw new AssistantError('unavailable', parsed.error)
  return { settings: parsed.data, remaining: Number(remaining) || 0 }
}
