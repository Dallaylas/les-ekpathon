// Turn-taking for the main assistant: the microphone is open only when it is
// the user's turn, never while the assistant thinks or speaks. Speech is
// stopped only by the "Σταμάτα" or "Σίγαση" buttons, never by the
// microphone (no barge-in). Pure module (timers passed in) so node:test can
// run it.

export type TurnState = 'listening' | 'thinking' | 'speaking' | 'muted' | 'off'

/** Pause after the assistant stops speaking (or thinking) before the microphone reopens. */
export const MIC_REOPEN_DELAY_MS = 500

export interface TurnInputs {
  /** The user wants the call on (false after "Κανονική λειτουργία" or without speech recognition). */
  callOn: boolean
  muted: boolean
  /** Something covers the conversation: the scanner, the history list, another screen. */
  covered: boolean
  /** A question is being answered. */
  busy: boolean
  speaking: boolean
}

export function turnState({ callOn, muted, covered, busy, speaking }: TurnInputs): TurnState {
  if (!callOn || covered) return 'off'
  if (muted) return 'muted'
  if (busy) return 'thinking'
  if (speaking) return 'speaking'
  return 'listening'
}

/** Only an utterance heard on the user's turn is sent. */
export function canSend(state: TurnState): boolean {
  return state === 'listening'
}

export interface Timers {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
}

export interface MicGate {
  /** Call with every new turn state. */
  update(state: TurnState): void
  /** The microphone is open right now. */
  readonly open: boolean
  dispose(): void
}

/**
 * Opens the microphone only in "listening", MIC_REOPEN_DELAY_MS after the
 * state became "listening"; closes it at once on any other state.
 */
export function createMicGate({
  start,
  stop,
  timers = globalThis as unknown as Timers,
  delayMs = MIC_REOPEN_DELAY_MS,
  trace,
}: {
  start: () => void
  stop: () => void
  timers?: Timers
  delayMs?: number
  trace?: (event: string, detail?: unknown) => void
}): MicGate {
  let state: TurnState = 'off'
  let open = false
  let timer: unknown = null
  const tr = (event: string, detail?: unknown) => {
    try {
      trace?.(event, detail)
    } catch {
      // tracing must not change behaviour
    }
  }

  function cancelTimer() {
    if (timer !== null) timers.clearTimeout(timer)
    timer = null
  }

  return {
    update(next) {
      state = next
      if (next !== 'listening') {
        cancelTimer()
        if (open) {
          open = false
          tr('turn: mic closed', next)
          stop()
        }
        return
      }
      if (open || timer !== null) return
      timer = timers.setTimeout(() => {
        timer = null
        if (state !== 'listening') return
        open = true
        tr('turn: mic opened')
        start()
      }, delayMs)
    },
    get open() {
      return open
    },
    dispose() {
      cancelTimer()
      if (open) stop()
      open = false
      state = 'off'
    },
  }
}
