import { forwardRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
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
    <MobileShell scroll={false} header={<TopBar title="Σάρωση barcode" onBack={() => onClose({ status: 'cancelled' })} />}>
      <ScanPage
        active
        onFound={(selection) => onClose({ status: 'found', selection })}
        onSearchInstead={() => onClose({ status: 'search_instead' })}
        onCameraFailed={() => onClose({ status: 'scan_unavailable' })}
      />
    </MobileShell>
  )
}
