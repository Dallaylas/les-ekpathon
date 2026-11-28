// The essence orb on first launch, as a timeline: it spawns in the middle
// (the point grows into the orb), the greeting plays on the first tap, then
// the orb shrinks into the top-right corner and stays there through every
// first-launch step until the profile is saved. Pure module (timers passed in)
// so node:test can run it; OnboardingScreen.tsx draws it.
//
//   mount      spawn in the middle, SPAWN_MS (reduced motion: in the corner at once, a still frame)
//   no tap     HINT_DELAY_MS after the spawn: "Πατήστε οπουδήποτε για να ξεκινήσετε" as text
//   first tap  the greeting is spoken (firstTouch.ts): mode "speaking" while it plays
//   its end    mode "idle", and the orb moves to the corner (CSS, SHRINK_MS ease-out)
//   no speech  blocked or unavailable: the same move, SHRINK_FALLBACK_MS later
//   saved      removed (after saveProfile)

/** The spawn: a point that grows into the full orb. */
export const SPAWN_MS = 2200
/** No tap this long after the spawn: the tap hint appears. */
export const HINT_DELAY_MS = 4000
/** Speech blocked or unavailable: the orb still moves to the corner this long after. */
export const SHRINK_FALLBACK_MS = 4000
/** The move into the corner (onboarding.css, ease-out). */
export const SHRINK_MS = 1200
/**
 * The orb's box (288px) is the same in the middle and in the corner, so the
 * canvas never resizes. Pixels, so the text size setting does not change it.
 * In the corner it is scaled by CORNER_SCALE: the orb itself (its soft layers,
 * radius orbRadius(288) ≈ 60px, plus their blur) is then about 96px (6rem)
 * across, in a 96px square at the top right; only its faint halo spills past.
 */
export const CENTER_SIZE_PX = 288
export const CORNER_SIZE_PX = 96
export const CORNER_SCALE = 0.6
/** Gap between the corner orb's square and the screen's top (below the safe-area inset) and right edges. */
export const CORNER_INSET_PX = 4

/** Shown as text when there has been no tap, so a sighted user knows what to do. */
export const TAP_TO_START = 'Πατήστε οπουδήποτε για να ξεκινήσετε'

export interface OrbView {
  /** Where the orb is: the middle (spawn, waiting for the greeting) or the top-right corner. */
  place: 'center' | 'corner'
  mode: 'speaking' | 'idle'
  /** The spawn has run (or was skipped): later mounts of the canvas start without an intro. */
  spawned: boolean
  /** The tap hint is shown. */
  hint: boolean
  /** False once the profile is saved: the orb is gone. */
  shown: boolean
}

export interface OrbTimelineDeps {
  /** prefers-reduced-motion: no spawn and no move; the orb starts in the corner. */
  reducedMotion: boolean
  setTimer: (callback: () => void, ms: number) => unknown
  clearTimer: (id: unknown) => void
  onChange: (view: OrbView) => void
}

export function initialOrbView(reducedMotion: boolean): OrbView {
  return reducedMotion
    ? { place: 'corner', mode: 'idle', spawned: true, hint: false, shown: true }
    : { place: 'center', mode: 'idle', spawned: false, hint: false, shown: true }
}

export function createOrbTimeline(deps: OrbTimelineDeps) {
  let view = initialOrbView(deps.reducedMotion)
  let tapped = false
  let greetingStarted = false
  let disposed = false
  const timers = new Set<unknown>()
  let fallback: unknown = null

  function set(patch: Partial<OrbView>) {
    if (disposed) return
    const nextView = { ...view, ...patch }
    if ((Object.keys(patch) as (keyof OrbView)[]).every((key) => nextView[key] === view[key])) return
    view = nextView
    deps.onChange(view)
  }

  function later(callback: () => void, ms: number) {
    const id = deps.setTimer(() => {
      timers.delete(id)
      if (!disposed) callback()
    }, ms)
    timers.add(id)
    return id
  }

  function cancel(id: unknown) {
    if (id === null) return
    deps.clearTimer(id)
    timers.delete(id)
  }

  /** The move to the corner, SHRINK_FALLBACK_MS from now unless something moves it sooner. */
  function shrinkLater() {
    cancel(fallback)
    fallback = later(() => set({ place: 'corner', mode: 'idle' }), SHRINK_FALLBACK_MS)
  }

  return {
    get view() {
      return view
    },
    /** On mount, once: the spawn, and the hint's timer. */
    start() {
      const spawnMs = deps.reducedMotion ? 0 : SPAWN_MS
      if (spawnMs) later(() => set({ spawned: true }), spawnMs)
      later(() => {
        if (!tapped) set({ hint: true })
      }, spawnMs + HINT_DELAY_MS)
    },
    /** The first tap anywhere: the hint goes; if the greeting never starts, the fallback still moves the orb. */
    tap() {
      if (tapped) return
      tapped = true
      set({ hint: false })
      if (!greetingStarted) shrinkLater()
    },
    greetingStarted() {
      greetingStarted = true
      cancel(fallback)
      fallback = null
      set({ mode: 'speaking' })
    },
    /** The greeting's onend: idle, and into the corner. */
    greetingEnded() {
      cancel(fallback)
      fallback = null
      set({ mode: 'idle', place: 'corner' })
    },
    /** Speech blocked or unavailable: idle, and into the corner after the fallback delay. */
    speechFailed() {
      set({ mode: 'idle' })
      shrinkLater()
    },
    /** First launch moved on without the greeting (a button answered): into the corner now. */
    skip() {
      tapped = true
      cancel(fallback)
      fallback = null
      set({ place: 'corner', mode: 'idle', hint: false, spawned: true })
    },
    /** After the profile is saved: the orb is removed. */
    remove() {
      set({ shown: false, hint: false })
      this.dispose()
    },
    dispose() {
      disposed = true
      for (const id of timers) deps.clearTimer(id)
      timers.clear()
    },
  }
}

export type OrbTimeline = ReturnType<typeof createOrbTimeline>
