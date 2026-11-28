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
  /** Speaks the voice question and its two buttons. */
  speakQuestion: (handlers: SpeakHandlers) => void
  /** False with ?unlock=off: no speech at all; the microphone opens right after the touch. */
  speech?: boolean
  startMicrophone: () => void
  /** Speech was blocked: show "Πατήστε ξανά για να ξεκινήσει η φωνή" and wait for another touch. */
  onBlocked: () => void
  /** Speech started (the hint can go). */
  onStarted?: () => void
}

const EVENTS = ['pointerdown', 'keydown'] as const

/** Installs the listener; returns a function that removes it. */
export function installFirstTouch(deps: FirstTouchDeps): () => void {
  let done = false
  /** A touch is being read out; further touches wait for it to start or be blocked. */
  let pending = false

  function remove() {
    for (const type of EVENTS) deps.target.removeEventListener(type, handle, true)
  }

  function finish() {
    done = true
    remove()
  }

  function handle(event: Event) {
    if (done || pending) return
    if (deps.isOnButton(event)) {
      finish() // the button's own action runs; no question speech on top of it
      return
    }
    deps.unlock()
    if (deps.speech === false) {
      finish()
      deps.onStarted?.()
      deps.startMicrophone()
      return
    }
    pending = true
    deps.speakQuestion({
      onStart: () => {
        pending = false
        finish() // only now: speech really started
        deps.onStarted?.()
      },
      // Only from the question's end: never while it is still being spoken.
      onEnd: () => deps.startMicrophone(),
      onBlocked: () => {
        pending = false // keep listening for another touch
        deps.onBlocked()
      },
    })
  }

  for (const type of EVENTS) deps.target.addEventListener(type, handle, true)
  return () => {
    done = true
    remove()
  }
}
