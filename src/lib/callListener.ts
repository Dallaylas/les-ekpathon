// Call mode: an always-open microphone that recovers on its own and always
// reports its real state. Pure module (the recognition class and timers are
// passed in) so node:test can drive it with a fake recognition object.
//
//   idle        created, never started
//   starting    start() called, waiting for the browser's onstart
//   listening   the browser confirmed it is listening
//   recovering  a session failed or stalled: reopening after a pause
//   blocked     permission refused, or the session would not start: needs retry()
//   stopped     stopped on purpose (muted, covered by another screen, call ended)
//
// Temporary errors (audio-capture, network) and sessions that end on their
// own are retried forever while the call is wanted. A session that does not
// report onstart within START_TIMEOUT_MS is aborted and reopened, up to
// MAX_START_ATTEMPTS times in a row.

export type ListenerState = 'idle' | 'starting' | 'listening' | 'recovering' | 'blocked' | 'stopped'

export interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}
export interface RecognitionErrorEvent {
  error: string
}
export interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
export type RecognitionConstructor = new () => Recognition

export interface CallListener {
  /** Opens the microphone and keeps it open, recovering from failures. */
  start(): void
  /** Closes the microphone; a half-heard utterance is dropped. */
  stop(): void
  /** After a block (e.g. the permission was granted since): starts again from scratch. */
  retry(): void
  /** Unique per listener, to confirm a screen uses exactly one. */
  readonly id: number
  readonly state: ListenerState
  /** Why it is blocked, in Greek; null otherwise. */
  readonly blockedReason: string | null
}

export interface CallListenerHandlers {
  /** Partial transcript of the utterance in progress (fires often). Use it to stop speech on barge-in. */
  onInterim: (text: string) => void
  /** The whole utterance, once the user has been silent for `silenceMs`. */
  onUtterance: (text: string) => void
  /** Error code from the browser, e.g. "not-allowed" or "network". */
  onError?: (code: string) => void
  /** Every state change, with the Greek reason when blocked. */
  onStateChange?: (state: ListenerState, blockedReason: string | null) => void
}

export interface Timers {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
}

/** Pause after the last word before an utterance counts as finished. */
export const CALL_SILENCE_MS = 1300
export const START_TIMEOUT_MS = 3000
export const MAX_START_ATTEMPTS = 5
export const RETRY_MIN_MS = 1000
export const RETRY_MAX_MS = 5000

let nextListenerId = 1

const PERMANENT_ERRORS = new Set(['not-allowed', 'service-not-allowed'])

export const BLOCKED_REASONS: Record<string, string> = {
  'not-allowed':
    'Δεν δόθηκε άδεια για το μικρόφωνο. Επιτρέψτε την από τις ρυθμίσεις του προγράμματος περιήγησης και πατήστε «Ακούστε ξανά».',
  'service-not-allowed':
    'Η αναγνώριση φωνής δεν επιτρέπεται σε αυτό το πρόγραμμα περιήγησης. Επιτρέψτε την από τις ρυθμίσεις και πατήστε «Ακούστε ξανά».',
  start_timeout: 'Το μικρόφωνο δεν ξεκίνησε, ενώ δοκιμάσαμε αρκετές φορές. Πατήστε «Ακούστε ξανά».',
}

export function createCallListenerWith(
  Recognition: RecognitionConstructor,
  handlers: CallListenerHandlers,
  {
    lang = 'el-GR',
    silenceMs = CALL_SILENCE_MS,
    timers = globalThis as unknown as Timers,
    trace,
    traceContext,
  }: {
    lang?: string
    silenceMs?: number
    timers?: Timers
    /** Debug trace of every step (see debugTrace.ts); never allowed to throw into the listener. */
    trace?: (event: string, detail?: unknown) => void
    /** Extra state for the trace when the session is stopped (e.g. the screen's micOpen). */
    traceContext?: () => unknown
  } = {},
): CallListener {
  const tr = (event: string, detail?: unknown) => {
    try {
      trace?.(event, detail)
    } catch {
      // tracing must not change behaviour
    }
  }
  /** Who stopped the recognition: a short stack and the screen's state, for the trace. */
  const traceStop = (what: string) => {
    if (!trace) return
    try {
      const stack = (new Error().stack ?? '')
        .split('\n')
        .slice(3, 7)
        .map((line) => line.trim().replace(/^at /, ''))
        .join(' < ')
      tr(`mic: ${what}`, { context: traceContext?.(), stack })
    } catch {
      // tracing must not change behaviour
    }
  }
  const id = nextListenerId++
  tr('mic: listener created', `id ${id}`)
  let state: ListenerState = 'idle'
  let blockedReason: string | null = null
  let wanted = false
  let active: Recognition | null = null
  /** Results of the current browser session already sent as utterances. */
  let consumed = 0
  let text = ''
  let silenceTimer: unknown
  let restartTimer: unknown
  let watchdogTimer: unknown
  /** Sessions in a row that never reported onstart. */
  let failedStarts = 0
  let retryDelay = RETRY_MIN_MS
  /** A temporary error in the current session: reopen after retryDelay when it ends. */
  let temporaryError = false
  /** The last error code of the current session, for the trace. */
  let lastError = ''

  function setState(next: ListenerState, reason: string | null = null) {
    if (state === next && blockedReason === reason) return
    state = next
    blockedReason = reason
    handlers.onStateChange?.(state, blockedReason)
  }

  function clearTimers() {
    timers.clearTimeout(silenceTimer)
    timers.clearTimeout(restartTimer)
    timers.clearTimeout(watchdogTimer)
  }

  function flush() {
    timers.clearTimeout(silenceTimer)
    const utterance = text.trim()
    text = ''
    tr('mic: flush', utterance ? `sent "${utterance}"` : 'nothing heard')
    if (utterance) handlers.onUtterance(utterance)
  }

  /** Drops the current session without triggering its handlers. */
  function dropSession() {
    const recognition = active
    active = null
    text = ''
    if (recognition) traceStop('recognition.abort()')
    recognition?.abort()
  }

  function block(code: string) {
    tr('mic: blocked', code)
    wanted = false
    clearTimers()
    dropSession()
    setState('blocked', BLOCKED_REASONS[code] ?? BLOCKED_REASONS.start_timeout)
  }

  /** Reopens after a pause that grows from 1 s to 5 s. */
  function reopenLater() {
    if (!wanted) return
    setState('recovering')
    const delay = retryDelay
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS)
    tr('mic: restart scheduled', `in ${delay} ms`)
    restartTimer = timers.setTimeout(open, delay)
  }

  function open() {
    if (!wanted) return
    const recognition = new Recognition()
    recognition.lang = lang
    recognition.interimResults = true
    recognition.continuous = true
    recognition.maxAlternatives = 1
    consumed = 0
    text = ''
    temporaryError = false
    lastError = ''
    let started = false

    recognition.onstart = () => {
      if (active !== recognition) return
      started = true
      failedStarts = 0
      timers.clearTimeout(watchdogTimer)
      tr('mic: onstart', 'session started')
      setState('listening')
    }
    recognition.onresult = (event) => {
      if (active !== recognition) return
      retryDelay = RETRY_MIN_MS // real audio: the microphone works again
      const parts: string[] = []
      for (let i = consumed; i < event.results.length; i++) parts.push(event.results[i]?.[0]?.transcript ?? '')
      text = parts.join(' ').replace(/\s+/g, ' ').trim()
      const latest = event.results[event.results.length - 1]
      tr('mic: result', { text, isFinal: Boolean(latest?.isFinal) })
      if (!text) return
      handlers.onInterim(text)
      timers.clearTimeout(silenceTimer)
      tr('mic: silence timer set', `${silenceMs} ms`)
      silenceTimer = timers.setTimeout(() => {
        if (active !== recognition) return
        tr('mic: silence timer fired')
        // Results so far belong to this utterance, even if the browser later finalizes them.
        consumed = event.results.length
        flush()
      }, silenceMs)
    }
    recognition.onerror = (event) => {
      if (active !== recognition) return
      tr('mic: onerror', event.error)
      if (event.error === 'no-speech' || event.error === 'aborted') return
      lastError = event.error
      handlers.onError?.(event.error)
      if (PERMANENT_ERRORS.has(event.error)) block(event.error)
      // audio-capture, network and any other error: temporary, retried with backoff, never given up.
      else temporaryError = true
    }
    recognition.onend = () => {
      if (active !== recognition) return
      active = null
      timers.clearTimeout(watchdogTimer)
      tr(
        'mic: onend',
        !wanted ? 'call stopped' : temporaryError ? `after error ${lastError}` : !started ? 'never started' : 'session ended by the browser',
      )
      flush() // the browser ended the session mid-utterance: send what was heard
      if (!wanted) return
      if (temporaryError || !started) {
        if (!started && ++failedStarts >= MAX_START_ATTEMPTS) {
          block('start_timeout')
          return
        }
        reopenLater()
      } else {
        // Browsers end continuous sessions after a while: reopen at once.
        tr('mic: restart scheduled', 'in 0 ms')
        restartTimer = timers.setTimeout(open, 0)
      }
    }

    active = recognition
    setState(failedStarts > 0 || state === 'recovering' ? 'recovering' : 'starting')
    // Watchdog: no onstart in time means a stalled session.
    watchdogTimer = timers.setTimeout(() => {
      if (active !== recognition || started) return
      tr('mic: watchdog fired', `no onstart in ${START_TIMEOUT_MS} ms`)
      dropSession()
      if (++failedStarts >= MAX_START_ATTEMPTS) {
        block('start_timeout')
        return
      }
      setState('recovering')
      open()
    }, START_TIMEOUT_MS)
    try {
      tr('mic: recognition.start()')
      recognition.start()
    } catch {
      tr('mic: start() threw')
      timers.clearTimeout(watchdogTimer)
      active = null
      reopenLater()
    }
  }

  function start() {
    if (wanted) return
    tr('mic: start requested')
    wanted = true
    failedStarts = 0
    retryDelay = RETRY_MIN_MS
    setState('starting')
    open()
  }

  return {
    start,
    stop() {
      if (wanted) traceStop('listener.stop()')
      wanted = false
      clearTimers()
      dropSession()
      setState('stopped')
    },
    retry() {
      tr('mic: retry requested')
      wanted = false
      clearTimers()
      dropSession()
      start()
    },
    id,
    get state() {
      return state
    },
    get blockedReason() {
      return blockedReason
    },
  }
}

/**
 * Creates the listener on first use and returns the same one ever after, so a
 * screen has exactly one (a new one per render would leave the old one running).
 */
export function onceListener(create: () => CallListener | null): () => CallListener | null {
  let made = false
  let listener: CallListener | null = null
  return () => {
    if (!made) {
      made = true
      listener = create()
    }
    return listener
  }
}
