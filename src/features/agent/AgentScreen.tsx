import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { createRecognizer, speaker, speechSupport, useSpeakerState, type Recognizer } from '../../lib/speech'
import { navigate } from '../../routing/useRoute'
import { ScanPage } from '../scan/ScanPage'
import { createToolRouter, runAgentTurn, type ChatMessage } from './agent.ts'
import { callRelay } from './relayClient'
import { chooseNormalModeThisSession } from './session'
import { createAgentTools, type ScanOutcome } from './tools'
import { DISCLAIMER, GREETING } from './messages'
import '../medication/medication.css'
import './agent.css'

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** Shown and spoken but never sent to the model (disclaimer, greeting, tool notices). */
  local?: boolean
}

let nextId = 1

/**
 * Voice assistant for blind users (#agent). Speech in and out in Greek, a
 * text box as the alternative, and one button back to the normal app.
 */
export function AgentScreen() {
  const support = useMemo(() => speechSupport(), [])
  const speakerState = useSpeakerState()
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: nextId++, role: 'assistant', text: DISCLAIMER, local: true },
    { id: nextId++, role: 'assistant', text: GREETING, local: true },
  ])
  // Latest messages for send(), which can run from a speech callback.
  const messagesRef = useRef(messages)
  useLayoutEffect(() => {
    messagesRef.current = messages
  }, [messages])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [status, setStatus] = useState('')
  const [scan, setScan] = useState<{ resolve: (outcome: ScanOutcome) => void } | null>(null)
  const inputId = useId()

  function addMessage(role: Message['role'], text: string, local = false): number {
    const id = nextId++
    setMessages((list) => [...list, { id, role, text, local }])
    return id
  }

  // Speak the disclaimer and greeting on open. Browsers may block speech until
  // the first tap: then "Ενεργοποίηση φωνής" appears (speakerState.blocked).
  useEffect(() => {
    speaker.speak(`${DISCLAIMER} ${GREETING}`)
    return () => speaker.stop()
  }, [])

  // --- Tools ---
  const router = useMemo(
    () =>
      createToolRouter(
        createAgentTools({
          announce(text) {
            addMessage('assistant', text, true)
            speaker.speak(text)
          },
          requestScan: () => new Promise<ScanOutcome>((resolve) => setScan({ resolve })),
        }),
      ),
    [],
  )

  function closeScan(outcome: ScanOutcome) {
    scan?.resolve(outcome)
    setScan(null)
  }

  // --- A turn ---
  async function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    speaker.stop()
    const history: ChatMessage[] = messagesRef.current
      .filter((m) => !m.local)
      .map((m) => ({ role: m.role, content: m.text }))
    const questionId = addMessage('user', question)
    setInput('')
    setBusy(true)
    setStatus('Σκέφτομαι…')
    const result = await runAgentTurn({ history, userText: question, relay: callRelay, router })
    // Emergency and dose turns never reach the model: keep them out of later requests too.
    const prechecked = result.kind === 'emergency' || result.kind === 'dose'
    if (prechecked) {
      setMessages((list) => list.map((m) => (m.id === questionId ? { ...m, local: true } : m)))
    }
    addMessage('assistant', result.reply, prechecked)
    if (!result.silent) speaker.speak(result.reply)
    setBusy(false)
    setStatus('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void send(input)
  }

  // --- Microphone: tap to listen, tap again to stop ---
  const onHeard = useEffectEvent((text: string) => void send(text))
  const recognizerRef = useRef<Recognizer | null>(null)
  useEffect(() => {
    recognizerRef.current = createRecognizer({
      onResult: (text) => onHeard(text),
      onEnd: () => {
        setListening(false)
        speaker.hold(false)
      },
      onError: (code) => {
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setStatus('Δεν δόθηκε άδεια για το μικρόφωνο. Επιτρέψτε την από τις ρυθμίσεις, ή γράψτε την ερώτησή σας.')
        } else if (code === 'no-speech') {
          setStatus('Δεν άκουσα κάτι. Πατήστε ξανά το μικρόφωνο και μιλήστε.')
        } else if (code !== 'aborted') {
          setStatus('Η αναγνώριση φωνής σταμάτησε. Δοκιμάστε ξανά ή γράψτε την ερώτησή σας.')
        }
      },
    })
    return () => recognizerRef.current?.stop()
  }, [])

  function toggleMic() {
    const recognizer = recognizerRef.current
    if (!recognizer) return
    if (listening) {
      recognizer.stop()
      return
    }
    // Never talk over the user: stop speaking and hold replies while listening.
    speaker.stop()
    speaker.hold(true)
    setStatus('')
    setListening(true)
    try {
      recognizer.start()
    } catch {
      setListening(false)
      speaker.hold(false)
    }
  }

  // --- Normal mode, always one tap away ---
  function goNormal() {
    chooseNormalModeThisSession()
    recognizerRef.current?.stop()
    speaker.stop()
    navigate('medicines', { replace: true })
  }

  // Focus the newest assistant message, so screen readers land on it.
  const lastAssistantRef = useRef<HTMLLIElement>(null)
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (!scan) lastAssistantRef.current?.focus()
  }, [lastAssistantId, scan])

  // --- Scan screen (opened by the add_medicine tool) ---
  if (scan) {
    return (
      <MobileShell
        scroll={false}
        header={
          <TopBar
            title="Σάρωση barcode"
            onBack={() => closeScan({ status: 'cancelled' })}
          />
        }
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

  const micLabel = listening ? 'Ακούω… πατήστε για τέλος' : 'Μιλήστε'

  return (
    <MobileShell
      scroll={false}
      header={<TopBar title="Φωνητικός βοηθός" />}
      footer={
        <div className="agent-controls">
          {support.recognition ? (
            <div className="agent-mic">
              <button
                type="button"
                className="agent-mic__button"
                aria-label="Μιλήστε"
                aria-pressed={listening}
                aria-describedby="agent-mic-label"
                onClick={toggleMic}
                disabled={busy}
              >
                <Icon name="mic" size={40} />
              </button>
              <span id="agent-mic-label" className="agent-mic__label">
                {micLabel}
              </span>
            </div>
          ) : (
            <p className="agent-note">
              Η αναγνώριση φωνής δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης. Γράψτε την
              ερώτησή σας.
            </p>
          )}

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
            <Button type="submit" variant="primary" disabled={busy || !input.trim()}>
              Αποστολή
            </Button>
          </form>
        </div>
      }
    >
      <div className="agent">
        <div className="agent__top">
          <Button variant="secondary" block onClick={goNormal}>
            Κανονική λειτουργία
          </Button>
          <div className="agent__playback">
            <Button variant="ghost" onClick={() => speaker.repeat()} disabled={!support.synthesis}>
              Επανάληψη
            </Button>
            <Button
              variant="ghost"
              onClick={() => speaker.stop()}
              disabled={!support.synthesis || !speakerState.speaking}
            >
              Σταμάτημα ομιλίας
            </Button>
          </div>
          {speakerState.blocked && (
            <Button variant="primary" block onClick={() => speaker.repeat()}>
              Ενεργοποίηση φωνής
            </Button>
          )}
          {!support.synthesis && (
            <p className="agent-note">
              Η εκφώνηση δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης. Οι απαντήσεις
              εμφανίζονται μόνο γραπτά.
            </p>
          )}
        </div>

        <ol className="agent__log" role="log" aria-live="polite" aria-label="Συνομιλία">
          {messages.map((m) => (
            <li
              key={m.id}
              ref={m.id === lastAssistantId ? lastAssistantRef : undefined}
              tabIndex={m.role === 'assistant' ? -1 : undefined}
              className={`agent-msg agent-msg--${m.role}${m.text === DISCLAIMER ? ' agent-msg--disclaimer' : ''}`}
            >
              <span className="visually-hidden">{m.role === 'user' ? 'Εσείς: ' : 'Βοηθός: '}</span>
              {m.text}
            </li>
          ))}
        </ol>

        <p className="agent__status" role="status">
          {status}
        </p>
      </div>
    </MobileShell>
  )
}
