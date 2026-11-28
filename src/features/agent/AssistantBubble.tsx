import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useOverlayHost } from '../../components/layout/overlayHost'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { EssenceOrb } from '../../components/visual/EssenceOrb'
import { speaker } from '../../lib/speech'
import { navigate } from '../../routing/useRoute'
import { bubbleScan } from '../scan/scanRequest'
import { voiceControlOn } from '../settings/settingsList'
import { useSettings } from '../settings/settingsStore'
import { AssistantLog, ConfirmButtons, MUTE_LABEL, STOP_LABEL } from './AssistantParts'
import { BUBBLE_STYLE, LONG_PRESS_MS, STATE_LABELS, bubbleState, createIdlePulse, panelView } from './bubbleLayout'
import { bubbleShowsOrb, orbModeFor } from './essenceMode'
import { setMicListening } from './micStatus'
import type { ReplyStyle } from './relayClient'
import { PHASE_LABEL, RETRY_LABEL, useAssistantCall } from './useAssistantCall'
import './agent.css'
import './bubble.css'

/**
 * Low-vision mode: the always-on assistant, kept small. A 56px round button
 * in the bottom-right corner of the screen's content (never over the top or
 * bottom bar) shows its state: a dot while listening, a speaker while
 * speaking, a crossed mic when muted. A tap opens the conversation in a
 * panel over at most the lower half of the screen; a long press toggles
 * mute. Hidden (microphone closed) while `hidden`, e.g. on the full-page assistant.
 */
export function AssistantBubble({ hidden, medicineId, style = 'short' }: { hidden: boolean; medicineId: string | null; style?: ReplyStyle }) {
  const host = useOverlayHost()
  const [open, setOpen] = useState(false)
  const settings = useSettings()
  const call = useAssistantCall({
    enabled: !hidden && host !== null,
    style,
    // The medicine card on screen ("this medicine"); the full-reply assistant skips the greeting.
    medicineId,
    greet: style !== 'full',
    // "Φωνητικός έλεγχος παντού": spoken sentences act on the screen (short replies only).
    voiceControl: voiceControlOn(settings),
    onClose: () => setOpen(false),
  })
  const { support, speakerState, phase, status, busy, listening, listenerState, muted } = call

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
  const stateId = useId()
  const [input, setInput] = useState('')

  // The scanner (asked for by add_medicine) opens as the full scan page, not in the panel.
  // The conversation opens with it, so the user comes back to the assistant after the scan.
  const scanRequest = call.scan
  const openScanPage = useEffectEvent(() => {
    const closeScan = call.closeScan // this request's
    bubbleScan.open(
      (outcome) => {
        setOpen(true)
        closeScan(outcome)
      },
      (path) => navigate(path),
    )
  })
  useEffect(() => {
    if (scanRequest) openScanPage()
  }, [scanRequest])
  const view = panelView({ open, scanning: scanRequest !== null, asking: call.namePrompt !== null })
  const panelOpen = view !== 'button'

  // Focus: into the panel when it opens, back to the small button when it closes.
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

  // --- Idle breathing pulse: on at every touch, off after 10 s without one (decoration only) ---
  const [pulsing, setPulsing] = useState(false)
  useEffect(() => {
    const pulse = createIdlePulse({ onChange: setPulsing })
    pulse.touch()
    const touch = () => pulse.touch()
    window.addEventListener('pointerdown', touch, { passive: true })
    window.addEventListener('keydown', touch)
    return () => {
      pulse.dispose()
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
    }
  }, [])

  // --- Long press on the small button toggles mute; a tap opens the panel ---
  const pressTimer = useRef<number | undefined>(undefined)
  const longPressed = useRef(false)
  function pressStart() {
    longPressed.current = false
    window.clearTimeout(pressTimer.current)
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true
      call.toggleMute()
      navigator.vibrate?.(30)
    }, LONG_PRESS_MS)
  }
  function pressEnd() {
    window.clearTimeout(pressTimer.current)
  }
  useEffect(() => () => window.clearTimeout(pressTimer.current), [])

  function openPanel() {
    if (longPressed.current) {
      longPressed.current = false
      return
    }
    // A tap also unlocks speech on browsers that block it until then.
    if (speakerState.blocked) speaker.repeat()
    setOpen(true)
  }

  function close() {
    if (call.namePrompt) call.cancelNameSearch()
    setOpen(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void call.send(input)
    setInput('')
  }

  if (hidden || !host) return null

  const blocked = !muted && listenerState === 'blocked'
  const speaking = call.turn === 'speaking'
  /** For screen readers, with the button's name "Βοηθός". */
  const stateText = muted
    ? 'Σίγαση'
    : listening
      ? 'Ακούω'
      : blocked
        ? RETRY_LABEL
        : speaking
          ? 'Μιλάω'
          : call.turn === 'thinking'
            ? PHASE_LABEL.thinking
            : PHASE_LABEL.starting

  // The visual state: shown by colour, an icon, motion (decoration) and always a text label.
  const visual = bubbleState({ muted, listening, turn: call.turn })
  /** The essence orb in the panel, the same mapping as the assistant page; shown only while speaking or listening. */
  const orbMode = orbModeFor(phase, speakerState.speaking)
  /** Three dots (thinking) or three bars (speaking); hidden from screen readers. */
  const motion =
    visual === 'thinking' ? (
      <span className="assistant-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    ) : visual === 'speaking' ? (
      <span className="assistant-wave" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    ) : null

  return createPortal(
    <div className="assistant-layer" style={BUBBLE_STYLE}>
      {!panelOpen && (
        // For sighted users only: the state as text beside the button (screen readers hear the button).
        <span className={`assistant-label assistant-label--${visual}`} aria-hidden="true">
          {motion}
          {STATE_LABELS[visual]}
        </span>
      )}
      {!panelOpen && (
        <button
          ref={bubbleRef}
          type="button"
          className={`assistant-dot assistant-dot--${visual}${pulsing && visual === 'idle' ? ' assistant-dot--pulse' : ''}`}
          aria-label="Βοηθός"
          aria-describedby={stateId}
          aria-expanded={false}
          onClick={openPanel}
          onPointerDown={pressStart}
          onPointerUp={pressEnd}
          onPointerLeave={pressEnd}
          onPointerCancel={pressEnd}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Icon name={muted ? 'micOff' : speaking ? 'speaker' : 'mic'} size={26} />
          {visual === 'listening' && <span className="assistant-ring" aria-hidden="true" />}
          <span id={stateId} className="visually-hidden">
            {stateText}. Πατήστε παρατεταμένα για σίγαση.
          </span>
        </button>
      )}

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
              Βοηθός
            </h2>
            <Button variant="secondary" onClick={close}>
              Κλείσιμο
            </Button>
          </div>

          <div className="assistant-panel__turn">
            <button type="button" className={`assistant-stop${speaking ? ' assistant-stop--active' : ''}`} onClick={call.stopSpeaking}>
              <span className="assistant-stop__mark" aria-hidden="true" />
              {STOP_LABEL}
            </button>
            {support.recognition &&
              (blocked ? (
                <button type="button" className="assistant-mute assistant-mute--blocked" onClick={call.retryMic}>
                  <Icon name="micOff" size={22} />
                  {RETRY_LABEL}
                </button>
              ) : (
                <button
                  type="button"
                  className={`assistant-mute${listening ? ' assistant-mute--on' : ''}`}
                  aria-pressed={muted}
                  onClick={call.toggleMute}
                >
                  <Icon name={muted ? 'micOff' : 'mic'} size={22} />
                  {MUTE_LABEL}
                  {listening && (
                    <>
                      <span className="assistant-ring assistant-ring--button" aria-hidden="true" />
                      <span className="assistant-tag" aria-hidden="true">
                        Ακούω
                      </span>
                    </>
                  )}
                </button>
              ))}
          </div>
          {call.namePrompt && (
            <p className="assistant-panel__ask" role="status">
              {call.namePrompt}
            </p>
          )}
          {speakerState.blocked && (
            <Button variant="primary" block onClick={() => speaker.repeat()}>
              Ενεργοποίηση φωνής
            </Button>
          )}
          <div className="assistant-panel__state">
            <p className={`assistant-panel__status assistant-panel__status--${visual}`}>
              {!status && motion}
              <span role="status">{status || PHASE_LABEL[phase]}</span>
            </p>
            {/* Decoration only (aria-hidden, no taps). The slot keeps its size when empty, so no control
                moves; no microphone stream of its own (the call listener has the microphone). */}
            <div className="assistant-panel__essence">
              {bubbleShowsOrb(orbMode) && <EssenceOrb mode={orbMode} micStream={null} introMs={0} transparent />}
            </div>
          </div>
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
          </div>
        </section>
      )}
    </div>,
    host,
  )
}
