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

export interface FirstTouchDeps {
  /** window in the app. */
  target: EventTarget
  /** The touch landed on a button (or inside one). */
  isOnButton: (event: Event) => boolean
  /** Must run synchronously inside the touch. */
  unlock: () => void
  /** Speaks the voice question and its two buttons. */
  speakQuestion: (handlers: SpeakHandlers) => void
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
    pending = true
    deps.unlock()
    deps.speakQuestion({
      onStart: () => {
        pending = false
        finish() // only now: speech really started
        deps.onStarted?.()
      },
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
