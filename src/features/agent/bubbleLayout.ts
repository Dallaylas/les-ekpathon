// Size and position of the low-vision assistant bubble. The bubble is drawn
// in the screen's overlay layer, which spans only the area between the top
// bar and the bottom bar, so a box inside that area never covers either bar.
// Pure module so node:test can run it.

/** The small round button, px. */
export const BUBBLE_SIZE = 56
/** Distance from the right and bottom edges of the area, px. */
export const BUBBLE_INSET = 12
/** The open panel covers at most this share of the area's height (the lower half). */
export const PANEL_MAX_FRACTION = 0.5
/** Holding the small button this long toggles mute instead of opening the panel. */
export const LONG_PRESS_MS = 600

export interface Area {
  width: number
  height: number
}

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** The small button's box: bottom-right corner of the area. */
export function bubbleBox(area: Area): Box {
  return {
    left: area.width - BUBBLE_INSET - BUBBLE_SIZE,
    top: area.height - BUBBLE_INSET - BUBBLE_SIZE,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
  }
}

/** The open panel's box: full width, the lower part of the area, at most half its height. */
export function panelBox(area: Area): Box {
  const height = Math.floor(area.height * PANEL_MAX_FRACTION)
  return { left: 0, top: area.height - height, width: area.width, height }
}

/** Whether a box stays inside the area, i.e. off the top and bottom bars. */
export function insideArea(box: Box, area: Area): boolean {
  return box.left >= 0 && box.top >= 0 && box.left + box.width <= area.width && box.top + box.height <= area.height
}

/** CSS custom properties for the component, from the same numbers. */
export const BUBBLE_STYLE = {
  '--bubble-size': `${BUBBLE_SIZE}px`,
  '--bubble-inset': `${BUBBLE_INSET}px`,
  '--bubble-panel-max': `${PANEL_MAX_FRACTION * 100}%`,
} as Record<string, string>

/**
 * What the bubble shows: the small button or the conversation. The scanner is
 * never drawn in the panel: it opens as the full scan page (#scan), and the
 * bubble is hidden there. A scan request opens the conversation, so after the
 * scan (found or cancelled) the user is back in the assistant.
 */
export function panelView({ open, scanning, asking }: { open: boolean; scanning: boolean; asking: boolean }): 'button' | 'chat' {
  return open || scanning || asking ? 'chat' : 'button'
}

// ---- Visual states (decoration only; behaviour and screen-reader text are unchanged) ----

export type BubbleState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted'

/** Every state is also shown as text, so colour and motion are never the only signal. */
export const STATE_LABELS: Record<BubbleState, string> = {
  idle: 'Βοηθός',
  listening: 'Ακούω',
  thinking: 'Σκέφτομαι…',
  speaking: 'Μιλάω',
  muted: 'Σίγαση',
}

export function bubbleState({ muted, listening, turn }: { muted: boolean; listening: boolean; turn: string }): BubbleState {
  if (muted) return 'muted'
  if (turn === 'thinking') return 'thinking'
  if (turn === 'speaking') return 'speaking'
  if (listening) return 'listening'
  return 'idle'
}

/** The assistant's own blue (the app's primary colour is green); white on it is 5.75:1. */
export const ASSISTANT_BLUE = '#1565c0'

/** The idle breathing pulse stops after this long without interaction. */
export const IDLE_PULSE_MS = 10_000

export interface IdleTimers {
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
}

/** The breathing pulse: on at every touch, off after IDLE_PULSE_MS without one. */
export function createIdlePulse({
  onChange,
  timers = globalThis as unknown as IdleTimers,
  idleMs = IDLE_PULSE_MS,
}: {
  onChange: (on: boolean) => void
  timers?: IdleTimers
  idleMs?: number
}) {
  let on = false
  let timer: unknown = null
  return {
    touch() {
      if (!on) {
        on = true
        onChange(true)
      }
      if (timer !== null) timers.clearTimeout(timer)
      timer = timers.setTimeout(() => {
        timer = null
        on = false
        onChange(false)
      }, idleMs)
    },
    dispose() {
      if (timer !== null) timers.clearTimeout(timer)
      timer = null
    },
    get on() {
      return on
    },
  }
}
