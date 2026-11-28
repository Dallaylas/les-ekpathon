// With the microphone always open, it can pick up the assistant's own voice
// from the speaker. Browsers' echo cancellation is not guaranteed, so heard
// text that mostly repeats what was just spoken is treated as echo, not as
// the user. Pure module (explicit .ts imports) so node:test can run it.

import { normalizeForCheck } from './safety.ts'

/** Speech recognition lags behind audio: text heard this long after speech ended can still be echo. */
export const ECHO_TAIL_MS = 1500
/** Share of heard words found in the spoken text above which it counts as echo. */
const ECHO_SHARE = 0.6

const words = (text: string) => normalizeForCheck(text).split(' ').filter((w) => w.length > 1)

/**
 * True when `heard` is probably the assistant's own voice: most of its words
 * occur in `spoken`. Text with no real words (noise) also counts as echo.
 */
export function isLikelyEcho(heard: string, spoken: string): boolean {
  const heardWords = words(heard)
  if (heardWords.length === 0) return true
  const spokenWords = new Set(words(spoken))
  if (spokenWords.size === 0) return false
  const shared = heardWords.filter((w) => spokenWords.has(w)).length
  return shared / heardWords.length >= ECHO_SHARE
}
