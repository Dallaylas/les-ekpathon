// When the assistant page shows the essence orb, and in which mode.
// Pure module so node:test can run it.

import type { OrbMode } from '../../components/visual/essence.ts'
import type { CallPhase } from './callState.ts'

/**
 * The orb is shown in every mode, blind mode included (it replaced the calm
 * page without a canvas). It stays decoration: aria-hidden, never a live
 * region, the state in text; one still frame under reduced motion, and only
 * breathing with an attention need (essence.ts).
 */
export function showsEssence(_assistantMode: string): boolean {
  return true
}

/**
 * The bubble's panel shows the orb only while the assistant speaks or
 * listens; idle keeps the panel calm (the state is in its text either way).
 */
export function bubbleShowsOrb(mode: OrbMode): boolean {
  return mode !== 'idle'
}

/** The orb's mode from the call: speaking only while speech is really playing; listening while the microphone is open. */
export function orbModeFor(phase: CallPhase, speaking: boolean): OrbMode {
  if (phase === 'speaking' && speaking) return 'speaking'
  if (phase === 'listening' || phase === 'hearing') return 'listening'
  return 'idle'
}
