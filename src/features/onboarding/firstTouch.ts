// The first touch on the first-launch voice screen: anywhere on the page
// (header included), in the capture phase. It unlocks speech, reads the
// question, then opens the microphone when the reading ends. A touch on a
// button only does what the button does. Pure module (the event target and
// actions passed in) so node:test can run it with a plain EventTarget.

export interface SpeakHandlers {
  onStart: () => void
  onEnd: () => void
  onBlocked: () => void
}

/** Test switch: ?unlock=off makes the first touch skip all speech and open the microphone at once. */
export function isUnlockOff(search: string): boolean {
  try {
    return new URLSearchParams(search).get('unlock') === 'off'
  } catch {
    return false
  }
}

/** The parts of speechSynthesis the idle check needs. */
export interface SynthState {
  speaking: boolean
  pending: boolean
  cancel(): void
}

/**
 * Before the microphone starts: speech must be idle, or the device may keep
 * the audio busy. If anything is speaking or queued, cancel it once.
 * Returns whether it had to cancel.
 */
export function prepareForMicrophone(synth: SynthState | null, trace?: (event: string, detail?: unknown) => void): boolean {
  if (!synth) return false
  const busy = synth.speaking || synth.pending
  try {
    trace?.('mic: speech idle check', { speaking: synth.speaking, pending: synth.pending, cancel: busy })
  } catch {
    // tracing must not change behaviour
  }
  if (busy) synth.cancel()
  return busy
}

export interface FirstTouchDeps {
  /** window in the app. */
  target: EventTarget
  /** The touch landed on a button (or inside one). */
  isOnButton: (event: Event) => boolean
  /** Must run synchronously inside the touch. */
  unlock: () => void
  /** Speaks screen 1's text. */
  speakQuestion: (handlers: SpeakHandlers) => void
  /** False with ?unlock=off: no speech at all; the microphone opens right after the touch. */
  speech?: boolean
  /** Also try to speak as soon as the page opens; if the browser blocks it, the first touch speaks instead. */
  speakOnOpen?: boolean
  startMicrophone: () => void
  /** Speech after a touch was blocked: show "Πατήστε ξανά για να ξεκινήσει η φωνή" and wait for another touch. */
  onBlocked: () => void
  /** Speech started (the hint can go). */
  onStarted?: () => void
}

const EVENTS = ['pointerdown', 'keydown'] as const

/** Installs the listener (and the page-open attempt); returns a function that removes it. */
export function installFirstTouch(deps: FirstTouchDeps): () => void {
  let done = false
  /** The reading in progress came from a touch; further touches wait for it to start or be blocked. */
  let touchPending = false
  /** Each reading attempt has a number, so a superseded attempt's late events are ignored. */
  let attempt = 0

  function remove() {
    for (const type of EVENTS) deps.target.removeEventListener(type, handle, true)
  }

  function finish() {
    done = true
    remove()
  }

  /** Reads screen 1. Blocked on open: silent (the touch listener stays). Blocked on a touch: the hint. */
  function read(from: 'open' | 'touch') {
    const mine = ++attempt
    touchPending = from === 'touch'
    deps.speakQuestion({
      onStart: () => {
        if (mine !== attempt || done) return
        touchPending = false
        finish() // only now: speech really started
        deps.onStarted?.()
      },
      // Only from the reading's end: never while it is still being spoken.
      onEnd: () => {
        if (mine === attempt) deps.startMicrophone()
      },
      onBlocked: () => {
        if (mine !== attempt || done) return
        touchPending = false // keep listening for a touch
        if (from === 'touch') deps.onBlocked()
      },
    })
  }

  function handle(event: Event) {
    if (done || touchPending) return
    if (deps.isOnButton(event)) {
      attempt++ // a page-open attempt still waiting no longer counts
      finish() // the button's own action runs; no reading on top of it
      return
    }
    deps.unlock()
    if (deps.speech === false) {
      attempt++
      finish()
      deps.onStarted?.()
      deps.startMicrophone()
      return
    }
    read('touch')
  }

  for (const type of EVENTS) deps.target.addEventListener(type, handle, true)
  if (deps.speakOnOpen && deps.speech !== false) read('open')
  return () => {
    done = true
    attempt++
    remove()
  }
}
