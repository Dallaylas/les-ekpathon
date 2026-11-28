import { forwardRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { WaveHeader } from '../../components/layout/WaveHeader'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { RETRY_LABEL } from './callState.ts'
import { ScanPage } from '../scan/ScanPage'
import { DISCLAIMER } from './messages'
import type { ScanOutcome } from './tools'
import type { AssistantMessage } from './useAssistantCall'

/** The conversation as text, newest last. */
export const AssistantLog = forwardRef<HTMLOListElement, { messages: AssistantMessage[] }>(function AssistantLog(
  { messages },
  ref,
) {
  return (
    <ol ref={ref} className="agent__log" role="log" aria-live="polite" aria-label="Συνομιλία">
      {messages.map((m) => (
        <li
          key={m.id}
          className={`agent-msg agent-msg--${m.role}${m.text === DISCLAIMER ? ' agent-msg--disclaimer' : ''}${m.interrupted ? ' agent-msg--interrupted' : ''}`}
        >
          <span className="visually-hidden">{m.role === 'user' ? 'Εσείς: ' : 'Βοηθός: '}</span>
          {m.text}
          {m.interrupted && <span className="agent-msg__note"> (διακόπηκε)</span>}
        </li>
      ))}
    </ol>
  )
})

/** Ναι / Όχι for a change waiting for confirmation (the same as saying it). */
export function ConfirmButtons({ onAnswer }: { onAnswer: (answer: string) => void }) {
  return (
    <div className="confirm-row" role="group" aria-label="Απάντηση στην ερώτηση επιβεβαίωσης">
      <Button variant="primary" onClick={() => onAnswer('Ναι')}>
        Ναι
      </Button>
      <Button variant="secondary" onClick={() => onAnswer('Όχι')}>
        Όχι
      </Button>
    </div>
  )
}

/** The barcode scanner, opened by the add_medicine tool. */
export function AssistantScan({ onClose }: { onClose: (outcome: ScanOutcome) => void }) {
  return (
    <MobileShell scroll={false} header={<WaveHeader title="Σάρωση barcode" onBack={() => onClose({ status: 'cancelled' })} />}>
      <ScanPage
        active
        onFound={(selection) => onClose({ status: 'found', selection })}
        onSearchInstead={() => onClose({ status: 'search_instead' })}
        onCameraFailed={(reason) => onClose({ status: 'scan_unavailable', reason })}
      />
    </MobileShell>
  )
}

export const STOP_LABEL = 'Σταμάτα'
export const MUTE_LABEL = 'Σίγαση'

/**
 * "Σταμάτα" and "Σίγαση", at the top of the screen so a blind user finds them
 * first. Σταμάτα stops speech and gives the turn back; Σίγαση closes the
 * microphone and stops speech, and opens it again on a second press. When the
 * microphone is blocked, Σίγαση's place shows "Ακούστε ξανά".
 */
export function TurnControls({
  onStop,
  muted,
  onMute,
  showMute,
  blocked,
  onRetry,
}: {
  onStop: () => void
  muted: boolean
  onMute: () => void
  showMute: boolean
  blocked: boolean
  onRetry: () => void
}) {
  return (
    <div className="turn-controls" role="group" aria-label="Ομιλία και μικρόφωνο">
      <button type="button" className="btn turn-button turn-button--stop" onClick={onStop}>
        <span className="turn-button__stop-mark" aria-hidden="true" />
        {STOP_LABEL}
      </button>
      {showMute &&
        (blocked ? (
          <button type="button" className="btn turn-button turn-button--retry" onClick={onRetry}>
            <Icon name="micOff" size={26} />
            {RETRY_LABEL}
          </button>
        ) : (
          <button type="button" className="btn turn-button" aria-pressed={muted} onClick={onMute}>
            <Icon name={muted ? 'micOff' : 'mic'} size={26} />
            {MUTE_LABEL}
          </button>
        ))}
    </div>
  )
}
