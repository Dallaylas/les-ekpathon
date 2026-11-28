// Debug trace for testing the first-launch microphone: every step from the
// microphone to the answer. Off by default; on with ?debug=1 in the URL or
// localStorage "clearmed-icf.debug" = "1". Kept in memory only (never stored
// or sent anywhere), mirrored to console.log with the prefix [debug].
// Recording never throws. Pure module (clock and log passed in) so
// node:test can run it.

export interface TraceEntry {
  /** Milliseconds since the page opened. */
  t: number
  event: string
  detail: string
}

export type TraceFn = (event: string, detail?: unknown) => void

export interface Trace {
  readonly enabled: boolean
  record: TraceFn
  entries(): readonly TraceEntry[]
  /** The whole log as plain text, oldest first, one entry per line. */
  text(): string
  /** Grows with every entry (for re-rendering). */
  version(): number
  /** Called after each new entry; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void
}

export const MAX_ENTRIES = 200
export const DEBUG_STORAGE_KEY = 'clearmed-icf.debug'

/** Short, single-line text for any detail value. */
function describe(detail: unknown): string {
  if (detail === undefined || detail === null) return ''
  if (typeof detail === 'string') return detail
  try {
    return JSON.stringify(detail)
  } catch {
    return String(detail)
  }
}

export function formatEntry({ t, event, detail }: TraceEntry): string {
  return `${(t / 1000).toFixed(2).padStart(7)}s  ${event}${detail ? `  ${detail}` : ''}`
}

export function createTrace({
  enabled,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  log = (line: string) => console.log(line),
  max = MAX_ENTRIES,
}: {
  enabled: boolean
  now?: () => number
  log?: (line: string) => void
  max?: number
}): Trace {
  const entries: TraceEntry[] = []
  const listeners = new Set<() => void>()
  let version = 0

  return {
    enabled,
    record(event, detail) {
      if (!enabled) return
      try {
        const entry: TraceEntry = { t: Math.round(now()), event, detail: describe(detail) }
        entries.push(entry)
        if (entries.length > max) entries.splice(0, entries.length - max)
        version++
        log(`[debug] ${formatEntry(entry)}`)
        listeners.forEach((listener) => listener())
      } catch {
        // The trace must never break the app.
      }
    },
    entries: () => entries,
    version: () => version,
    text: () => entries.map(formatEntry).join('\n'),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** ?debug=1 in the URL, or localStorage "clearmed-icf.debug" = "1". */
export function isDebugEnabled(search: string, storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    if (new URLSearchParams(search).get('debug') === '1') return true
    return storage?.getItem(DEBUG_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function browserDebugEnabled(): boolean {
  if (typeof window === 'undefined') return false
  let storage: Storage | null = null
  try {
    storage = window.localStorage
  } catch {
    // storage blocked
  }
  return isDebugEnabled(window.location.search, storage)
}

/** The app's trace: decided once, when the page opens. */
export const trace: Trace = createTrace({ enabled: browserDebugEnabled() })
