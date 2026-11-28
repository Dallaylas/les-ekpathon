import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { createCallListener, speaker, speechSupport, useSpeakerState, type CallListener } from '../../lib/speech'
import { navigate } from '../../routing/useRoute'
import { ScanPage } from '../scan/ScanPage'
import { createToolRouter, runAgentTurn, type ChatMessage } from './agent.ts'
import { ChatHistory } from './ChatHistory'
import { newChatId, saveChat, type ChatEntry } from './chatStore'
import { ECHO_TAIL_MS, isLikelyEcho } from './echo.ts'
import { callRelay } from './relayClient'
import { normalizeForCheck } from './safety.ts'
import { chooseNormalModeThisSession } from './session'
import { createConfirmations } from './confirmation.ts'
import { createAgentTools, type MedicineChange, type ScanOutcome } from './tools'
import { DISCLAIMER, GREETING } from './messages'
import '../medication/medication.css'
import './agent.css'

interface Message extends ChatEntry {
  id: number
  /** The disclaimer and greeting: shown at the top, never saved or sent. */
  intro?: boolean
}

type CallPhase = 'off' | 'muted' | 'listening' | 'hearing' | 'thinking' | 'speaking'

const PHASE_LABEL: Record<CallPhase, string> = {
  off: 'Η κλήση έκλεισε',
  muted: 'Μικρόφωνο σε σίγαση',
  listening: 'Σας ακούω. Ρωτήστε ό,τι θέλετε.',
  hearing: 'Σας ακούω…',
  thinking: 'Σκέφτομαι…',
  speaking: 'Μιλάω. Μιλήστε για να με διακόψετε.',
}

let nextId = 1

/** Was the assistant speaking just now? Recognition lags, so a short tail counts too. */
const recentlySpoke = () => performance.now() - speaker.lastSpokeAt < ECHO_TAIL_MS

/**
 * Voice assistant for blind users (#agent), working like a phone call: the
 * microphone stays open, a question is sent when the user pauses, and the
 * user can talk over a reply to stop it and ask something new. Typing is the
 * alternative; each conversation is saved on the device.
 */
export function AgentScreen() {
  const support = useMemo(() => speechSupport(), [])
  const speakerState = useSpeakerState()
  const [chat] = useState(() => ({ id: newChatId(), startedAt: new Date().toISOString() }))
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: nextId++, role: 'assistant', text: DISCLAIMER, local: true, intro: true },
    { id: nextId++, role: 'assistant', text: GREETING, local: true, intro: true },
  ])
  // Latest messages for send(), which runs from speech callbacks.
  const messagesRef = useRef(messages)
  useLayoutEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [callOn, setCallOn] = useState(support.recognition)
  const [muted, setMuted] = useState(false)
  const [interim, setInterim] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [typing, setTyping] = useState(!support.recognition)
  const [input, setInput] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [scan, setScan] = useState<{ resolve: (outcome: ScanOutcome) => void } | null>(null)
  const inputId = useId()

  function addMessage(entry: ChatEntry): number {
    const id = nextId++
    setMessages((list) => [...list, { id, ...entry }])
    return id
  }

  // Save the conversation on the device after every change.
  useEffect(() => {
    saveChat({
      ...chat,
      messages: messages.filter((m) => !m.intro).map(({ role, text, local, interrupted }) => ({ role, text, local, interrupted })),
    })
  }, [chat, messages])

  // Speak the disclaimer and greeting on open. Browsers may block speech until
  // the first tap: then "Ενεργοποίηση φωνής" appears (speakerState.blocked).
  useEffect(() => {
    speaker.speak(`${DISCLAIMER} ${GREETING}`)
    return () => speaker.stop()
  }, [])

  // --- Tools ---
  // Changes to the saved medicines wait here for the user's spoken yes.
  const confirmations = useMemo(() => createConfirmations<MedicineChange>(), [])
  /** The confirmation question waiting for an answer, for the Ναι / Όχι buttons. */
  const [confirmQuestion, setConfirmQuestion] = useState<string | null>(null)
  const router = useMemo(
    () =>
      createToolRouter(
        createAgentTools({
          confirmations,
          announce(text) {
            addMessage({ role: 'assistant', text, local: true })
            speaker.speak(text)
          },
          requestScan: () => new Promise<ScanOutcome>((resolve) => setScan({ resolve })),
        }),
      ),
    [confirmations],
  )

  function closeScan(outcome: ScanOutcome) {
    scan?.resolve(outcome)
    setScan(null)
  }

  // --- A turn. A new question cancels the one still being answered. ---
  const turnRef = useRef<{ controller: AbortController; questionId: number } | null>(null)

  async function send(text: string) {
    const question = text.trim()
    if (!question) return
    speaker.stop()
    setInterim('')

    const previous = turnRef.current
    if (previous) {
      previous.controller.abort()
      // The cut-off question stays in the log but isn't sent to the model again.
      setMessages((list) =>
        list.map((m) => (m.id === previous.questionId ? { ...m, local: true, interrupted: true } : m)),
      )
    }
    const history: ChatMessage[] = messagesRef.current
      .filter((m) => !m.local && m.id !== previous?.questionId)
      .map((m) => ({ role: m.role, content: m.text }))
    // Only the answer right after a confirmation question can approve its change.
    confirmations.userTurn(question)
    setConfirmQuestion(null)
    const questionId = addMessage({ role: 'user', text: question })
    const controller = new AbortController()
    turnRef.current = { controller, questionId }
    setInput('')
    setBusy(true)
    setStatus('')

    const result = await runAgentTurn({ history, userText: question, relay: callRelay, router, signal: controller.signal })
    if (result.kind === 'cancelled' || turnRef.current?.controller !== controller) return
    turnRef.current = null
    // Emergency and dose turns never reach the model: keep them out of later requests too.
    const prechecked = result.kind === 'emergency' || result.kind === 'dose'
    if (prechecked) {
      setMessages((list) => list.map((m) => (m.id === questionId ? { ...m, local: true } : m)))
    }
    let reply = result.reply
    let silent = result.silent
    if (result.kind === 'model') {
      // A change waits for a yes: the user hears the app's own question, whatever the model wrote.
      const confirm = confirmations.deliver()
      if (confirm) {
        if (!reply.includes(confirm)) reply = confirm
        silent = false
        setConfirmQuestion(confirm)
      }
    }
    addMessage({ role: 'assistant', text: reply, local: prechecked })
    if (!silent) speaker.speak(reply)
    setBusy(false)
  }

  // Stop the current turn if the screen closes mid-answer.
  useEffect(() => () => turnRef.current?.controller.abort(), [])

  function submit(event: FormEvent) {
    event.preventDefault()
    void send(input)
  }

  // --- The call: microphone open while the call is on, not muted, and nothing covers the screen ---
  // Whether the utterance being heard began while the assistant was (just) speaking.
  // Decided at its first words: by the time it ends, the speech may long be over.
  const heardDuringSpeech = useRef<boolean | null>(null)
  const isEcho = (text: string) => {
    heardDuringSpeech.current ??= recentlySpoke()
    return !normalizeForCheck(text) || (heardDuringSpeech.current && isLikelyEcho(text, speaker.lastText))
  }

  const onInterim = useEffectEvent((text: string) => {
    if (isEcho(text)) return
    // The user is talking: stop speaking at once (the question is sent after the pause).
    if (speaker.state.speaking) speaker.stop()
    setInterim(text)
  })
  const onUtterance = useEffectEvent((text: string) => {
    const echo = isEcho(text)
    heardDuringSpeech.current = null
    if (echo) {
      setInterim('')
      return
    }
    void send(text)
  })
  const onListenError = useEffectEvent((code: string) => {
    if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
      setCallOn(false)
      setTyping(true)
      setStatus('Δεν δόθηκε άδεια για το μικρόφωνο. Επιτρέψτε την από τις ρυθμίσεις και πατήστε το μικρόφωνο, ή γράψτε την ερώτησή σας.')
    } else if (code === 'network') {
      setStatus('Η αναγνώριση φωνής χρειάζεται σύνδεση στο διαδίκτυο.')
    }
  })

  const listenerRef = useRef<CallListener | null>(null)
  useEffect(() => {
    listenerRef.current = createCallListener({
      onInterim: (text) => onInterim(text),
      onUtterance: (text) => onUtterance(text),
      onError: (code) => onListenError(code),
    })
    return () => listenerRef.current?.stop()
  }, [])

  const micOpen = callOn && !muted && !scan && !showHistory
  useEffect(() => {
    const listener = listenerRef.current
    if (!listener) return
    if (micOpen) listener.start()
    else listener.stop()
  }, [micOpen])

  function startCall() {
    setStatus('')
    setMuted(false)
    setCallOn(true)
    // A tap also unlocks speech on browsers that block it until then.
    if (speakerState.blocked) speaker.repeat()
  }

  function endCall() {
    setCallOn(false)
    setInterim('')
    speaker.stop()
    turnRef.current?.controller.abort()
    turnRef.current = null
    setBusy(false)
  }

  // --- Normal mode, always one tap away ---
  function goNormal() {
    chooseNormalModeThisSession()
    endCall()
    navigate('medicines', { replace: true })
  }

  // Keep the newest message in view.
  const logRef = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages, typing])

  // --- Scan screen (opened by the add_medicine tool) ---
  if (scan) {
    return (
      <MobileShell
        scroll={false}
        header={<TopBar title="Σάρωση barcode" onBack={() => closeScan({ status: 'cancelled' })} />}
      >
        <ScanPage
          active
          onFound={(selection) => closeScan({ status: 'found', selection })}
          onSearchInstead={() => closeScan({ status: 'search_instead' })}
          onCameraFailed={() => closeScan({ status: 'scan_unavailable' })}
        />
      </MobileShell>
    )
  }

  if (showHistory) return <ChatHistory currentId={chat.id} onClose={() => setShowHistory(false)} />

  const phase: CallPhase = busy
    ? 'thinking'
    : speakerState.speaking
      ? 'speaking'
      : !callOn
        ? 'off'
        : muted
          ? 'muted'
          : interim
            ? 'hearing'
            : 'listening'
  const lastReply = [...messages].reverse().find((m) => m.role === 'assistant')?.text ?? ''
  const caption = interim || (phase === 'speaking' || phase === 'off' || phase === 'muted' ? lastReply : '')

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
          {typing && (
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
          {confirmQuestion && !busy && (
            <div className="confirm-row" role="group" aria-label="Απάντηση στην ερώτηση επιβεβαίωσης">
              <Button variant="primary" onClick={() => void send('Ναι')}>
                Ναι
              </Button>
              <Button variant="secondary" onClick={() => void send('Όχι')}>
                Όχι
              </Button>
            </div>
          )}
          <div className="call-controls__row">
            {support.recognition && (
              <button
                type="button"
                className="call-button"
                aria-pressed={muted || !callOn}
                onClick={() => (callOn ? setMuted((m) => !m) : startCall())}
              >
                <span className="call-button__circle">
                  <Icon name={muted || !callOn ? 'micOff' : 'mic'} size={32} />
                </span>
                Σίγαση
              </button>
            )}
            <button type="button" className="call-button" aria-pressed={typing} onClick={() => setTyping((t) => !t)}>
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

        <div className={`call call--${phase}`}>
          <div className="call__orb" aria-hidden="true">
            <Icon name={phase === 'muted' || phase === 'off' ? 'micOff' : phase === 'speaking' ? 'speaker' : 'mic'} size={48} />
          </div>
          <p className="call__phase" role="status">
            {status || PHASE_LABEL[phase]}
          </p>
          {caption && (
            <p className={`call__caption${interim ? ' call__caption--user' : ''}`} aria-hidden="true">
              {caption}
            </p>
          )}
        </div>

        <details ref={logRef} className="call__transcript" open={typing || undefined}>
          <summary>Κείμενο συνομιλίας</summary>
          <ol className="agent__log" role="log" aria-live="polite" aria-label="Συνομιλία">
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
        </details>
      </div>
    </MobileShell>
  )
}
