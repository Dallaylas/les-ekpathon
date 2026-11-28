import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { speaker } from '../../lib/speech'
import { navigate } from '../../routing/useRoute'
import { AssistantLog, AssistantScan, ConfirmButtons, TurnControls } from './AssistantParts'
import { ChatHistory } from './ChatHistory'
import { chooseNormalModeThisSession } from './session'
import { PHASE_LABEL, RETRY_LABEL, useAssistantCall } from './useAssistantCall'
import { EssenceOrb } from '../../components/visual/EssenceOrb'
import { useSettings } from '../settings/settingsStore'
import { orbModeFor, showsEssence } from './essenceMode'
import '../medication/medication.css'
import './agent.css'

/**
 * Voice assistant for blind users (#agent), working like a phone call: the
 * microphone stays open, a question is sent when the user pauses, and the
 * user can talk over a reply to stop it and ask something new. Typing is the
 * alternative; each conversation is saved on the device.
 */
export function AgentScreen() {
  const [showHistory, setShowHistory] = useState(false)
  const [typing, setTyping] = useState(false)
  const call = useAssistantCall({ enabled: !showHistory, style: 'full', onMicDenied: () => setTyping(true) })
  const { support, speakerState, messages, phase, caption, interim, status, busy, callOn, muted } = call
  const showTyping = typing || !support.recognition
  // The essence orb, for low-vision and sighted users; blind mode keeps the calm page with no canvas.
  const essence = showsEssence(useSettings().assistantMode)
  const [input, setInput] = useState('')
  const inputId = useId()

  function submit(event: FormEvent) {
    event.preventDefault()
    void call.send(input)
    setInput('')
  }

  // --- Normal mode, always one tap away ---
  function goNormal() {
    chooseNormalModeThisSession()
    call.endCall()
    navigate('medicines', { replace: true })
  }

  // Keep the newest message in view.
  const logRef = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages, showTyping])

  if (call.scan) return <AssistantScan onClose={call.closeScan} />
  if (showHistory) return <ChatHistory currentId={call.chat.id} onClose={() => setShowHistory(false)} />

  return (
    <MobileShell
      scroll={false}
      header={
        <TopBar
          title="Φωνητικός βοηθός"
          actions={
            <button
              type="button"
              className="icon-button"
              aria-label="Προηγούμενες συνομιλίες"
              onClick={() => setShowHistory(true)}
            >
              <Icon name="history" size={28} />
            </button>
          }
        />
      }
      footer={
        <div className="call-controls">
          {showTyping && (
            <form className="agent-form" onSubmit={submit}>
              <label className="visually-hidden" htmlFor={inputId}>
                Γράψτε την ερώτησή σας
              </label>
              <input
                id={inputId}
                className="input"
                type="text"
                autoComplete="off"
                placeholder="Γράψτε την ερώτησή σας"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <Button type="submit" variant="primary" disabled={!input.trim()}>
                Αποστολή
              </Button>
            </form>
          )}
          {call.confirmQuestion && !busy && <ConfirmButtons onAnswer={(answer) => void call.send(answer)} />}
          <div className="call-controls__row">
            <button type="button" className="call-button" aria-pressed={showTyping} onClick={() => setTyping((t) => !t)}>
              <span className="call-button__circle">
                <Icon name="keyboard" size={32} />
              </span>
              Γράψτε
            </button>
          </div>
        </div>
      }
    >
      <div className="agent">
        <div className="agent__top">
          {/* First on the screen, so a blind user finds them first. */}
          <TurnControls
            onStop={call.stopSpeaking}
            muted={muted || !callOn}
            onMute={call.toggleMute}
            showMute={support.recognition}
            blocked={phase === 'blocked'}
            onRetry={call.retryMic}
          />
          <Button variant="secondary" block onClick={goNormal}>
            Κανονική λειτουργία
          </Button>
          {speakerState.blocked && (
            <Button variant="primary" block onClick={() => speaker.repeat()}>
              Ενεργοποίηση φωνής
            </Button>
          )}
          {!support.recognition && (
            <p className="agent-note">
              Η αναγνώριση φωνής δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης. Γράψτε την ερώτησή σας.
            </p>
          )}
          {!support.synthesis && (
            <p className="agent-note">
              Η εκφώνηση δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης. Οι απαντήσεις εμφανίζονται μόνο γραπτά.
            </p>
          )}
        </div>

        <div className={`call call--${phase}${essence ? ' call--essence' : ''}`}>
          {essence ? (
            // A layer of its own; the text below sits on its own panel. The microphone belongs to
            // the call listener, so listening uses the breathing fallback (no second stream).
            <div className="call__essence">
              <EssenceOrb mode={orbModeFor(phase, speakerState.speaking)} micStream={null} />
            </div>
          ) : (
            <div className="call__orb" aria-hidden="true">
              <Icon
                name={phase === 'speaking' ? 'speaker' : phase === 'listening' || phase === 'hearing' || phase === 'thinking' ? 'mic' : 'micOff'}
                size={48}
              />
            </div>
          )}
          <p className="call__phase" role="status">
            {status || PHASE_LABEL[phase]}
          </p>
          {phase === 'blocked' && (
            <>
              {call.blockedReason && <p className="agent-note">{call.blockedReason}</p>}
              <Button variant="primary" onClick={call.retryMic}>
                {RETRY_LABEL}
              </Button>
            </>
          )}
          {caption && (
            <p className={`call__caption${interim ? ' call__caption--user' : ''}`} aria-hidden="true">
              {caption}
            </p>
          )}
        </div>

        <details ref={logRef} className="call__transcript" open={showTyping || undefined}>
          <summary>Κείμενο συνομιλίας</summary>
          <AssistantLog messages={messages} />
        </details>
      </div>
    </MobileShell>
  )
}
