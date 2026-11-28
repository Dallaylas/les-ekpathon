import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useOverlayHost } from '../../components/layout/overlayHost'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { speaker } from '../../lib/speech'
import { ScanPage } from '../scan/ScanPage'
import { AssistantLog, ConfirmButtons, STOP_LABEL } from './AssistantParts'
import { setMicListening } from './micStatus'
import { PHASE_LABEL, RETRY_LABEL, useAssistantCall } from './useAssistantCall'
import './agent.css'
import './bubble.css'

/**
 * Low-vision mode: an always-on assistant bubble over every screen. It is
 * always in call mode (listens, speaks replies, can be talked over), with a
 * mute button that also shows whether it is listening. Tapping "Βοηθός"
 * opens the conversation as text over the current screen. The app stays
 * usable by hand throughout. Hidden (microphone closed) while `hidden`, e.g.
 * on the full-page assistant.
 */
export function AssistantBubble({ hidden }: { hidden: boolean }) {
  const host = useOverlayHost()
  const [open, setOpen] = useState(false)
  // Short replies that point to the screen; the user can see it. No microphone without a screen to draw on.
  const call = useAssistantCall({ enabled: !hidden && host !== null, style: 'short' })
  const { support, speakerState, phase, caption, status, busy, listening, listenerState, muted } = call

  // Tell other screens (e.g. the scanner's "Ακούω") whether this microphone is really listening.
  const publishListening = listening && !hidden
  useEffect(() => {
    setMicListening(publishListening)
  }, [publishListening])
  useEffect(() => () => setMicListening(false), [])

  const bubbleRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const logRef = useRef<HTMLOListElement>(null)
  const titleId = useId()
  const inputId = useId()
  const [input, setInput] = useState('')

  // The add_medicine tool asked for the scanner: show it in the panel.
  const panelOpen = open || call.scan !== null

  // Focus: into the panel when it opens, back to the bubble when it closes.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (panelOpen) headingRef.current?.focus()
    else if (wasOpen.current) bubbleRef.current?.focus()
    wasOpen.current = panelOpen
  }, [panelOpen])

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [call.messages, panelOpen])

  function openPanel() {
    // A tap also unlocks speech on browsers that block it until then.
    if (speakerState.blocked) speaker.repeat()
    setOpen(true)
  }

  function close() {
    if (call.scan) call.closeScan({ status: 'cancelled' })
    setOpen(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void call.send(input)
    setInput('')
  }

  if (hidden || !host) return null

  // The pill shows the microphone's real state: listening, starting, blocked, or muted.
  const blocked = !muted && listenerState === 'blocked'
  const stateLabel = muted
    ? 'Σίγαση'
    : listening
      ? 'Ακούω'
      : blocked
        ? RETRY_LABEL
        : call.turn === 'speaking'
          ? 'Μιλάω'
          : call.turn === 'thinking'
            ? PHASE_LABEL.thinking
            : PHASE_LABEL.starting
  const muteButton = support.recognition && (
    <button
      type="button"
      className={`assistant-mute${listening ? ' assistant-mute--on' : ''}${blocked ? ' assistant-mute--blocked' : ''}`}
      onClick={call.toggleMute}
    >
      <Icon name={listening ? 'mic' : 'micOff'} size={26} />
      <span>{stateLabel}</span>
      <span className="visually-hidden">
        {blocked ? '' : muted ? ', πατήστε για να σας ακούω' : ', πατήστε για σίγαση'}
      </span>
    </button>
  )

  const showCaption = !panelOpen && caption && (phase === 'hearing' || phase === 'speaking')

  return createPortal(
    <>
      <div className="assistant-bubble">
        {showCaption && (
          <p className="assistant-bubble__caption" aria-hidden="true">
            {caption}
          </p>
        )}
        {busy && !panelOpen && (
          <p className="assistant-bubble__caption" role="status">
            {PHASE_LABEL.thinking}
          </p>
        )}
        <div className="assistant-bubble__row">
          <button type="button" className="assistant-stop" onClick={call.stopSpeaking}>
            <span className="assistant-stop__mark" aria-hidden="true" />
            {STOP_LABEL}
          </button>
          {muteButton}
          <button
            ref={bubbleRef}
            type="button"
            className="assistant-bubble__main"
            aria-expanded={panelOpen}
            onClick={openPanel}
          >
            <Icon name="mic" size={34} />
            <span>Βοηθός</span>
          </button>
        </div>
      </div>

      {panelOpen && (
        <section
          className="assistant-panel"
          role="dialog"
          aria-labelledby={titleId}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
          }}
        >
          <div className="assistant-panel__head">
            <h2 id={titleId} ref={headingRef} tabIndex={-1} className="assistant-panel__title">
              {call.scan ? 'Σάρωση barcode' : 'Βοηθός'}
            </h2>
            <Button variant="secondary" onClick={close}>
              {call.scan ? 'Άκυρο' : 'Κλείσιμο'}
            </Button>
          </div>

          {call.scan ? (
            <div className="assistant-panel__scan">
              <ScanPage
                active
                onFound={(selection) => call.closeScan({ status: 'found', selection })}
                onSearchInstead={() => call.closeScan({ status: 'search_instead' })}
                onCameraFailed={() => call.closeScan({ status: 'scan_unavailable' })}
              />
            </div>
          ) : (
            <>
              {speakerState.blocked && (
                <Button variant="primary" block onClick={() => speaker.repeat()}>
                  Ενεργοποίηση φωνής
                </Button>
              )}
              <p className="assistant-panel__status" role="status">
                {status || PHASE_LABEL[phase]}
              </p>
              {phase === 'blocked' && call.blockedReason && <p className="agent-note">{call.blockedReason}</p>}
              <AssistantLog ref={logRef} messages={call.messages} />
              <div className="assistant-panel__controls">
                {call.confirmQuestion && !busy && <ConfirmButtons onAnswer={(answer) => void call.send(answer)} />}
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
                {muteButton}
              </div>
            </>
          )}
        </section>
      )}
    </>,
    host,
  )
}
