/**
 * Error monitoring without a third party.
 *
 * Unexpected errors in the live site are sent to report_client_error() in the
 * database, which groups them, removes anything personal and caps the volume.
 * Administrators read them under Admin, Errors. Nothing is sent while developing
 * or testing, and reporting can never cause an error of its own.
 */
import { env } from './env'
import { getSupabase } from './supabase'

export const RELEASE: string = import.meta.env.VITE_RELEASE || 'local'

/** Most reports one page load sends. A loop can't flood the database. */
const MAX_REPORTS = 10

/** Not faults in Uniquest: browser noise, blocked scripts and lost connections. */
const IGNORED = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /AbortError|The (user|operation) aborted/i,
  /Failed to fetch$|NetworkError when attempting|Load failed$|Network request failed/i,
  /^Request timed out/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
]

export interface ErrorReport {
  message: string
  stack: string | null
  path: string
}

/** What to send for an error, or null when it isn't worth sending. */
export function describeError(error: unknown, path: string): ErrorReport | null {
  let message: string
  let stack: string | null = null
  if (error instanceof Error) {
    message =
      error.name && error.name !== 'Error' ? `${error.name}: ${error.message}` : error.message
    stack = error.stack ?? null
  } else if (typeof error === 'string') {
    message = error
  } else if (error && typeof error === 'object' && 'message' in error) {
    message = String((error as { message: unknown }).message)
  } else {
    return null
  }
  message = message.replace(/\s+/g, ' ').trim()
  if (!message || IGNORED.some((re) => re.test(message) || (stack ? re.test(stack) : false)))
    return null
  return {
    message: message.slice(0, 500),
    stack: stack?.slice(0, 4000) ?? null,
    // Only the path: queries and fragments can carry tokens and searches.
    path: path.split(/[?#]/)[0]!.slice(0, 200) || '/',
  }
}

type Send = (report: ErrorReport) => Promise<void>

/** A reporter that sends each fault once per page load, up to MAX_REPORTS. */
export function createReporter(send: Send, enabled: boolean) {
  const seen = new Set<string>()
  return (error: unknown, path = window.location.pathname): void => {
    if (!enabled || seen.size >= MAX_REPORTS) return
    const report = describeError(error, path)
    if (!report) return
    const key = `${report.message}|${report.stack?.split('\n')[1] ?? ''}`
    if (seen.has(key)) return
    seen.add(key)
    send(report).catch(() => undefined)
  }
}

const sendToDatabase: Send = async (report) => {
  const client = await getSupabase()
  await client.rpc('report_client_error', {
    p_message: report.message,
    p_stack: report.stack,
    p_path: report.path,
    p_release: RELEASE,
  })
}

export const reportError = createReporter(
  sendToDatabase,
  import.meta.env.PROD && env.isSupabaseConfigured && import.meta.env.MODE !== 'test',
)

/** Errors nothing else caught: in event handlers, timers and promises. */
export function startMonitoring(): void {
  window.addEventListener('error', (event) => reportError(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason))
  // After a new release, an open tab may ask for files that no longer exist.
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewVersion()) event.preventDefault()
  })
}

const RELOAD_KEY = 'uniquest:reloaded-at'

export function isStaleBuildError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    message,
  )
}

/**
 * Loads the new release once. Returns false when it reloaded moments ago, so a
 * real outage shows the error page instead of reloading forever.
 */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}
