// When the assistant page shows the essence orb, and in which mode.
// Pure module so node:test can run it.

import type { OrbMode } from '../../components/visual/essence.ts'
import type { CallPhase } from './callState.ts'

/** Blind mode keeps the calm page: no canvas at all. Low-vision and sighted users see the orb. */
export function showsEssence(assistantMode: string): boolean {
  return assistantMode !== 'blind'
}

/** The orb's mode from the call: speaking only while speech is really playing; listening while the microphone is open. */
export function orbModeFor(phase: CallPhase, speaking: boolean): OrbMode {
  if (phase === 'speaking' && speaking) return 'speaking'
  if (phase === 'listening' || phase === 'hearing') return 'listening'
  return 'idle'
}
