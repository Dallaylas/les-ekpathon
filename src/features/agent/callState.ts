// What the assistant screen shows about the call, derived from the real
// listener state. Pure module (explicit .ts imports) so node:test can run it.

import type { CallListener, ListenerState } from '../../lib/callListener.ts'

export type CallPhase = 'off' | 'muted' | 'starting' | 'blocked' | 'listening' | 'hearing' | 'thinking' | 'speaking'

export const PHASE_LABEL: Record<CallPhase, string> = {
  off: 'Η κλήση έκλεισε',
  muted: 'Σίγαση',
  starting: 'Ξεκινά το μικρόφωνο…',
  blocked: 'Το μικρόφωνο δεν είναι διαθέσιμο. Πατήστε για να δοκιμάσετε ξανά.',
  listening: 'Σας ακούω',
  hearing: 'Σας ακούω…',
  thinking: 'Σκέφτομαι…',
  // No barge-in: the user takes the turn back with "Σταμάτα".
  speaking: 'Μιλάω. Πατήστε Σταμάτα για να μιλήσετε.',
}

/** Label of the retry button shown when the listener is blocked. */
export const RETRY_LABEL = 'Ακούστε ξανά'

export interface MicInputs {
  /** The user wants the call on (false only after "Κανονική λειτουργία" or without speech recognition). */
  callOn: boolean
  muted: boolean
  /** The barcode scanner covers the conversation. */
  scanOpen: boolean
  /** False while another view covers it (history list, another screen). */
  enabled: boolean
}

/**
 * Whether the microphone should be open: only "the user wants the call on
 * and nothing covers it". Errors and blocks are the listener's business,
 * never this. `reasons` says why it is closed (for a dev-only log).
 */
export function micWanted({ callOn, muted, scanOpen, enabled }: MicInputs): { open: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (!callOn) reasons.push('call off')
  if (muted) reasons.push('muted')
  if (scanOpen) reasons.push('scan open')
  if (!enabled) reasons.push('covered (history or another screen)')
  return { open: reasons.length === 0, reasons }
}

/** Starts or stops the listener to match micWanted: closing the scan or history starts it again. */
export function syncListener(listener: Pick<CallListener, 'start' | 'stop'> | null, open: boolean) {
  if (!listener) return
  if (open) listener.start()
  else listener.stop()
}

export interface PhaseInputs {
  busy: boolean
  speaking: boolean
  callOn: boolean
  muted: boolean
  listener: ListenerState
  /** Partial transcript of what the user is saying. */
  interim: string
}

/** The phase shown on screen. Never "listening" unless the listener really is. */
export function callPhase({ busy, speaking, callOn, muted, listener, interim }: PhaseInputs): CallPhase {
  if (busy) return 'thinking'
  if (speaking) return 'speaking'
  if (!callOn) return 'off'
  if (muted) return 'muted'
  if (listener === 'blocked') return 'blocked'
  if (listener !== 'listening') return 'starting' // idle, starting, recovering, or stopped by a covering view
  return interim ? 'hearing' : 'listening'
}
