import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  createCallListener,
  speaker,
  speechSupport,
  useSpeakerState,
  type CallListener,
  type ListenerState,
} from '../../lib/speech'
import { callPhase, micWanted, syncListener } from './callState.ts'
import { createToolRouter, runAgentTurn, type ChatMessage } from './agent.ts'
import { newChatId, saveChat, type ChatEntry } from './chatStore'
import { createConfirmations } from './confirmation.ts'
import { ECHO_TAIL_MS, isLikelyEcho } from './echo.ts'
import { DISCLAIMER, GREETING } from './messages'
import { callRelay } from './relayClient'
import { normalizeForCheck } from './safety.ts'
import { navigate } from '../../routing/useRoute'
import { settingsStore, updateSettings, type AssistantMode } from '../settings/settingsStore'
import { createAgentTools, type PendingChange, type ScanOutcome } from './tools'

export interface AssistantMessage extends ChatEntry {
  id: number
  /** The disclaimer and greeting: shown at the top, never saved or sent. */
  intro?: boolean
}

export { PHASE_LABEL, RETRY_LABEL, type CallPhase } from './callState.ts'

let nextId = 1

/** Was the assistant speaking just now? Recognition lags, so a short tail counts too. */
const recentlySpoke = () => performance.now() - speaker.lastSpokeAt < ECHO_TAIL_MS

function speakUnlessSilenced(silenced: { current: boolean }, text: string) {
  if (!silenced.current) speaker.speak(text)
}

interface Options {
  /** False while something else covers the conversation (history list, another screen): the microphone closes. */
  enabled?: boolean
  /** Muting also silences the assistant: nothing is spoken until unmuted (the low-vision bubble). */
  muteSilences?: boolean
  /** The microphone permission was refused (the screen can offer typing). */
  onMicDenied?: () => void
}

/**
 * One voice-assistant conversation, working like a phone call: the
 * microphone stays open, a question is sent when the user pauses, and the
 * user can talk over a reply to stop it. Shared by the full-page assistant
 * (#agent, blind mode) and the low-vision bubble; the agent loop, tools,
 * safety checks and spoken confirmations are the same for both.
 */
export function useAssistantCall({ enabled = true, muteSilences = false, onMicDenied }: Options = {}) {
  const support = useMemo(() => speechSupport(), [])
  const speakerState = useSpeakerState()
  const [chat] = useState(() => ({ id: newChatId(), startedAt: new Date().toISOString() }))
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    { id: nextId++, role: 'assistant', text: DISCLAIMER, local: true, intro: true },
    { id: nextId++, role: 'assistant', text: GREETING, local: true, intro: true },
  ])
  // Latest values for send(), which runs from speech callbacks.
  const messagesRef = useRef(messages)
  useLayoutEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const [callOn, setCallOn] = useState(support.recognition)
  const [muted, setMuted] = useState(false)
  /** True while muting also silences speech (the bubble). Read by callbacks, not during render. */
  const silencedRef = useRef(false)
  useLayoutEffect(() => {
    silencedRef.current = muteSilences && muted
  }, [muteSilences, muted])
  const [interim, setInterim] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [scan, setScan] = useState<{ resolve: (outcome: ScanOutcome) => void } | null>(null)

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
  // the first tap: then speakerState.blocked is set and the screen offers a button.
  useEffect(() => {
    speaker.speak(`${DISCLAIMER} ${GREETING}`)
    return () => speaker.stop()
  }, [])

  // --- Tools ---
  // Changes to the saved medicines wait here for the user's spoken yes.
  const confirmations = useMemo(() => createConfirmations<PendingChange>(), [])
  /** The confirmation question waiting for an answer, for the Ναι / Όχι buttons. */
  const [confirmQuestion, setConfirmQuestion] = useState<string | null>(null)
  /** A voice-help change from update_settings, applied once the reply has been spoken. */
  const pendingModeRef = useRef<AssistantMode | null>(null)
  /** A new object per request, so the effect below re-runs for each one. */
  const [modeRequest, setModeRequest] = useState<object | null>(null)
  const router = useMemo(
    () =>
      createToolRouter(
        createAgentTools({
          confirmations,
          assistantMode: () => pendingModeRef.current ?? settingsStore.get().assistantMode,
          setAssistantMode(mode) {
            pendingModeRef.current = mode
            setModeRequest({})
          },
          announce(text) {
            addMessage({ role: 'assistant', text, local: true })
            speakUnlessSilenced(silencedRef, text)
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
    // Muting the bubble silences replies too; the text still appears.
    if (!silent) speakUnlessSilenced(silencedRef, reply)
    setBusy(false)
  }

  // Stop the current turn if the conversation closes mid-answer.
  useEffect(() => () => turnRef.current?.controller.abort(), [])

  // --- The call: microphone open while the call is on, not muted, and nothing covers it ---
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
  // The listener recovers from temporary errors by itself; only a refused permission needs the user.
  const onListenError = useEffectEvent((code: string) => {
    if (code === 'not-allowed' || code === 'service-not-allowed') onMicDenied?.()
  })

  /** The listener's real state, so the screen never says "Σας ακούω" when it isn't. */
  const [listenerState, setListenerState] = useState<ListenerState>('idle')
  const [blockedReason, setBlockedReason] = useState<string | null>(null)

  const listenerRef = useRef<CallListener | null>(null)
  useEffect(() => {
    listenerRef.current = createCallListener({
      onInterim: (text) => onInterim(text),
      onUtterance: (text) => onUtterance(text),
      onError: (code) => onListenError(code),
      onStateChange: (state, reason) => {
        setListenerState(state)
        setBlockedReason(reason)
      },
    })
    return () => listenerRef.current?.stop()
  }, [])

  // Open only while the user wants the call and nothing covers it; closing the scan or
  // the history list opens it again.
  const mic = micWanted({ callOn, muted, scanOpen: scan !== null, enabled })
  const micOpen = mic.open
  const closedBy = mic.reasons.join(', ')
  useEffect(() => {
    if (import.meta.env?.DEV && closedBy) console.debug(`[mic] stopped by the screen: ${closedBy}`)
    syncListener(listenerRef.current, micOpen)
  }, [micOpen, closedBy])

  /** "Ακούστε ξανά": start again after a block (e.g. permission granted in the browser settings). */
  function retryMic() {
    setStatus('')
    listenerRef.current?.retry()
    // A tap also unlocks speech on browsers that block it until then.
    if (speakerState.blocked) speaker.repeat()
  }

  // Switching voice help can close this assistant (the bubble, or the full page), so it
  // waits until the reply about it has been answered and spoken.
  useEffect(() => {
    const mode = pendingModeRef.current
    if (!mode || busy || speakerState.speaking) return
    pendingModeRef.current = null
    updateSettings({ assistantMode: mode })
    if (mode === 'blind') navigate('agent', { replace: true })
    else if (mode === 'low-vision' && window.location.hash === '#agent') navigate('medicines', { replace: true })
  }, [modeRequest, busy, speakerState.speaking])
  // Leaving the conversation before then still applies an approved change.
  useEffect(
    () => () => {
      if (pendingModeRef.current) updateSettings({ assistantMode: pendingModeRef.current })
    },
    [],
  )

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

  /** Mutes or unmutes; restarts the call if the microphone was off. Muting can also silence speech. */
  function toggleMute() {
    if (!callOn) {
      startCall()
      return
    }
    if (!muted && listenerState === 'blocked') {
      retryMic()
      return
    }
    const next = !muted
    setMuted(next)
    if (next) {
      setInterim('')
      if (muteSilences) speaker.stop()
    }
  }

  const phase = callPhase({ busy, speaking: speakerState.speaking, callOn, muted, listener: listenerState, interim })
  const lastReply = [...messages].reverse().find((m) => m.role === 'assistant')?.text ?? ''
  const caption = interim || (phase === 'speaking' || phase === 'off' || phase === 'muted' ? lastReply : '')

  return {
    support,
    speakerState,
    chat,
    messages,
    send,
    busy,
    status,
    interim,
    phase,
    caption,
    callOn,
    muted,
    /** The microphone is listening right now (confirmed by the browser). */
    listening: micOpen && listenerState === 'listening',
    listenerState,
    /** Why the microphone is blocked, in Greek. */
    blockedReason,
    retryMic,
    toggleMute,
    endCall,
    confirmQuestion,
    scan,
    closeScan,
  }
}
