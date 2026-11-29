import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  createCallListener,
  speaker,
  speechSupport,
  useSpeakerState,
  type CallListener,
  type ListenerState,
} from '../../lib/speech'
import { trace } from '../../lib/debugTrace'
import { callPhase, micWanted } from './callState.ts'
import { createToolRouter, runAgentTurn, type ChatMessage, type Relay } from './agent.ts'
import { newChatId, saveChat, type ChatEntry } from './chatStore'
import { createConfirmations } from './confirmation.ts'
import { DISCLAIMER, GREETING } from './messages'
import { greetingToSpeak, introOwnsSpeech, noteStopped, type SpeakerNow } from './intro.ts'

/** The speaker's state as intro.ts reads it. */
const speakerNow = (): SpeakerNow => ({ lastText: speaker.lastText, speaking: speaker.state.speaking, blocked: speaker.state.blocked })
import { callRelay, type ReplyStyle } from './relayClient'
import { canSend, createMicGate, turnState, type MicGate } from './turns.ts'
import { navigate } from '../../routing/useRoute'
import { settingsStore, updateSettings, type AssistantMode } from '../settings/settingsStore'
import { createAgentTools, saveAddedMedicine, type PendingChange, type ScanOutcome } from './tools'
import type { Selection } from '../medicines/types'
import { addCommand, answerAddFlow, answerCancel, commandAddFlow, currentQuestion, startAddFlow, type AddFlowState, type AddStep } from './addFlow.ts'
import { interpretField } from './fieldClient.ts'
import { EMERGENCY_REPLY, precheck } from './safety.ts'
import { START_NAME_SEARCH, chooseOption, nameQuestion, searchByName, type NameSearchState } from './addByName.ts'
import { loadMedicines } from '../medicines/medicineStore'
import { strengthLabel } from '../medicines/format'
import { isAlreadySaved } from './tools'
import { CANCELLED, confirmAnswer, doneText, interpretCommand, type ScreenAction, type ScreenCommand } from '../voice/screenActions.ts'
import { performCommand, screenActions } from '../voice/domActions'

export interface AssistantMessage extends ChatEntry {
  id: number
  /** The disclaimer and greeting: shown at the top, never saved or sent. */
  intro?: boolean
}

export { PHASE_LABEL, RETRY_LABEL, type CallPhase } from './callState.ts'

let nextId = 1

function speakUnlessSilenced(silenced: { current: boolean }, text: string) {
  if (!silenced.current && !speaker.state.readingCard) speaker.speak(text)
}

interface Options {
  /** False while something else covers the conversation (history list, another screen): the microphone closes. */
  enabled?: boolean
  /** Reply style sent to the relay: "full" (blind page) or "short" (low-vision bubble). */
  style?: ReplyStyle
  /** Saved medicine currently displayed while the user talks to the assistant. */
  medicineId?: string | null
  /** Speak the opening greeting when this assistant starts. */
  greet?: boolean
  /** The microphone permission was refused (the screen can offer typing). */
  onMicDenied?: () => void
  /** "Φωνητικός έλεγχος παντού": spoken sentences can tap, fill, open, go back and scroll on any screen (the bubble). */
  voiceControl?: boolean
  /** Closes the assistant's panel ("κλείσε" with nothing else to close). */
  onClose?: () => void
}

/**
 * One voice-assistant conversation, turn by turn: the microphone is open only
 * on the user's turn (turns.ts), a question is sent when the user pauses,
 * and the assistant then thinks and speaks with the microphone closed.
 * Speech stops only with "Σταμάτα" or "Σίγαση" (no barge-in). Shared by the
 * full-page assistant (#agent, blind mode, full replies) and the low-vision
 * bubble (short replies); the agent loop, tools, safety checks and spoken
 * confirmations are the same for both.
 */
export function useAssistantCall({
  enabled = true,
  style = 'full',
  medicineId = null,
  greet = true,
  onMicDenied,
  voiceControl = false,
  onClose,
}: Options = {}) {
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
  /** Muted: nothing is spoken until unmuted (the text still appears). Read by callbacks, not during render. */
  const silencedRef = useRef(false)
  useLayoutEffect(() => {
    silencedRef.current = muted
  }, [muted])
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
  // Straight after onboarding the welcome (intro.ts) is already speaking, with this
  // greeting as its second part: then nothing more is said, and it is not cut off.
  useEffect(() => {
    if (!greet) return
    const opening = greetingToSpeak(speakerNow())
    if (opening) speaker.speak(opening)
    return () => {
      if (!introOwnsSpeech(speakerNow())) speaker.stop()
    }
  }, [greet])

  // --- Tools ---
  // Changes to the saved medicines wait here for the user's spoken yes.
  const confirmations = useMemo(() => createConfirmations<PendingChange>(), [])
  /** The confirmation question waiting for an answer, for the Ναι / Όχι buttons. */
  const [confirmQuestion, setConfirmQuestion] = useState<string | null>(null)
  /** A voice-help change from update_settings, applied once the reply has been spoken. */
  const pendingModeRef = useRef<AssistantMode | null>(null)
  /** A new object per request, so the effect below re-runs for each one. */
  const [modeRequest, setModeRequest] = useState<object | null>(null)
  const routerRef = useRef<ReturnType<typeof createToolRouter> | null>(null)
  const medicineIdRef = useRef(medicineId)
  useLayoutEffect(() => {
    medicineIdRef.current = medicineId
  }, [medicineId])

  // --- Voice control of the screen (screenActions.ts): read by callbacks ---
  const screenControlRef = useRef(false)
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    screenControlRef.current = style === 'short' && voiceControl
    onCloseRef.current = onClose
  }, [style, voiceControl, onClose])
  /** A destructive screen action asked about, waiting for the user's spoken yes or no. */
  const pendingScreenRef = useRef<{ command: ScreenCommand; actions: ScreenAction[] } | null>(null)
  const doScreen = (command: ScreenCommand) => performCommand(command, { closeAssistant: () => onCloseRef.current?.() })

  /** The tool router, made once on first use. */
  function getRouter() {
    return (routerRef.current ??= createToolRouter(
      createAgentTools({
        confirmations,
        currentMedicineId: () => medicineIdRef.current,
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
        startAdd({ selection, name, regimen, given, duplicate }) {
          const step = startAddFlow({ name, regimen, given, duplicate })
          addRef.current = { flow: step.state, selection }
          addFirstSayRef.current = step.say
        },
        startNameSearch(say) {
          nameRef.current = START_NAME_SEARCH
          addFirstSayRef.current = say
          setNamePrompt(say)
        },
        screen: {
          enabled: () => screenControlRef.current,
          actions: () => screenActions(),
          perform: doScreen,
        },
      }),
    ))
  }

  function closeScan(outcome: ScanOutcome) {
    scan?.resolve(outcome)
    setScan(null)
  }

  // --- A turn. A new question cancels the one still being answered. ---
  const turnRef = useRef<{ controller: AbortController; questionId: number } | null>(null)
  /** The relay, with this conversation's reply style (the only extra field sent). */
  const relay = useMemo<Relay>(() => (messages, signal) => callRelay(messages, signal, style), [style])

  // --- Adding a medicine: the browser asks, reads back and saves (addFlow.ts) ---
  /** The add flow in progress, with the chosen package. Lives here until the yes (no model memory needed). */
  const addRef = useRef<{ flow: AddFlowState; selection: Selection } | null>(null)
  /** The flow's first question, spoken instead of the model's reply to the add_medicine turn. */
  const addFirstSayRef = useRef<string | null>(null)
  /** No scanner: the name search in progress (addByName.ts), run by the browser. */
  const nameRef = useRef<NameSearchState | null>(null)
  /** What the name search is asking now, shown in the bubble's panel. */
  const [namePrompt, setNamePrompt] = useState<string | null>(null)

  /** Stops the name search (the bubble's panel was closed). */
  function cancelNameSearch() {
    nameRef.current = null
    setNamePrompt(null)
  }

  /** Starts the details flow for a chosen package (the same flow as after a scan). */
  function beginDetails(selection: Selection): string {
    const name = `${selection.medicine.brand} ${strengthLabel(selection.pkg.strength)}`.trim()
    const step = startAddFlow({
      name,
      regimen: { slots: [], dose: '', meal: null, duration: '', unit: 'days' },
      given: [],
      duplicate: isAlreadySaved(selection),
    })
    addRef.current = { flow: step.state, selection }
    return step.say
  }

  /** One answer in the name search: the name is searched by the browser; a choice is understood and checked. */
  async function answerName(text: string) {
    const state = nameRef.current
    if (!state) return
    addMessage({ role: 'user', text, local: true })
    if (precheck(text)?.kind === 'emergency') {
      addMessage({ role: 'assistant', text: EMERGENCY_REPLY, local: true })
      speakUnlessSilenced(silencedRef, EMERGENCY_REPLY)
      return
    }
    setBusy(true)
    let say: string
    if (state.stage === 'name') {
      const db = await loadMedicines()
      const step = searchByName(db.medicines, text)
      trace.record('add: name search', { text, stage: step.state.stage })
      say = step.selection ? beginDetails(step.selection) : step.say
      nameRef.current = step.selection ? null : step.state
    } else {
      const question = nameQuestion(state)
      const value = question ? await interpretField(question, text, { trace: trace.enabled ? trace.record : undefined }) : null
      const step = chooseOption(state, value)
      say = step.selection ? beginDetails(step.selection) : step.say
      nameRef.current = step.selection ? null : step.state
    }
    setNamePrompt(nameRef.current ? say : null)
    addMessage({ role: 'assistant', text: say, local: true })
    speakUnlessSilenced(silencedRef, say)
    setBusy(false)
  }

  /** One answer in the add flow: understood (fieldClient.ts), checked and applied (addFlow.ts); never sent to the chat model. */
  async function answerAdd(text: string) {
    const current = addRef.current
    if (!current) return
    const question = currentQuestion(current.flow)
    addMessage({ role: 'user', text, local: true })
    // An emergency still gets the 112 reply at once; the flow waits.
    if (precheck(text)?.kind === 'emergency') {
      addMessage({ role: 'assistant', text: EMERGENCY_REPLY, local: true })
      speakUnlessSilenced(silencedRef, EMERGENCY_REPLY)
      return
    }
    setBusy(true)
    setConfirmQuestion(null)
    // "επόμενο" / "παράλειψε", "πίσω", "ακύρωσε" (and the yes or no after it): handled here, no model.
    const command = current.flow.stage === 'cancelling' ? null : addCommand(text)
    let step: AddStep
    let value: unknown = null
    if (current.flow.stage === 'cancelling') step = answerCancel(current.flow, text)
    else if (command) step = commandAddFlow(current.flow, command)
    else {
      value = question ? await interpretField(question, text, { trace: trace.enabled ? trace.record : undefined }) : null
      if (addRef.current !== current) return // the flow ended meanwhile
      step = answerAddFlow(current.flow, value)
    }
    trace.record('add: step', { command, value, say: step.say, finished: step.finished ?? null })
    if (step.save) {
      // The single save: the reducer returns `save` only once, at the yes.
      saveAddedMedicine(current.selection, step.save.regimen, step.save.answers)
    }
    addRef.current = step.finished ? null : { ...current, flow: step.state }
    if (step.say) {
      // The outcome goes into the chat history (status and name), so the model knows; questions stay local.
      addMessage({ role: 'assistant', text: step.say, local: !step.finished })
      speakUnlessSilenced(silencedRef, step.say)
    }
    const next = addRef.current ? currentQuestion(addRef.current.flow) : null
    if (addRef.current?.flow.stage === 'cancelling') setConfirmQuestion(step.say)
    else if (next?.field === 'confirm' || next?.field === 'duplicate') setConfirmQuestion(next.text)
    setBusy(false)
  }

  /** A short local reply (screen control): shown, spoken, never sent to the model. */
  function localReply(said: string, reply: string) {
    addMessage({ role: 'user', text: said, local: true })
    addMessage({ role: 'assistant', text: reply, local: true })
    speakUnlessSilenced(silencedRef, reply)
  }

  /**
   * Voice control: a sentence that is a screen command is done here, checked
   * against the screen's actions; a destructive one waits for a spoken yes.
   * Returns false for anything else (the assistant answers as usual).
   */
  function handleScreenCommand(said: string): boolean {
    const pending = pendingScreenRef.current
    if (pending) {
      pendingScreenRef.current = null
      setConfirmQuestion(null)
      const answer = confirmAnswer(said)
      if (answer === 'yes') {
        const done = doScreen(pending.command)
        localReply(said, done ? doneText(pending.command, pending.actions) : 'Αυτό δεν υπάρχει πια στην οθόνη.')
        return true
      }
      if (answer === 'no') {
        localReply(said, CANCELLED)
        return true
      }
      // Anything else drops the question; the sentence is handled as new.
    }
    const actions = screenActions()
    const decision = interpretCommand(said, actions)
    trace.record('voice control', { said, decision })
    if (decision.kind === 'not-command') return false
    speaker.stop()
    if (decision.kind === 'do') {
      const done = doScreen(decision.command)
      localReply(said, done ? decision.say : 'Αυτό δεν υπάρχει πια στην οθόνη.')
    } else if (decision.kind === 'confirm') {
      pendingScreenRef.current = { command: decision.command, actions }
      setConfirmQuestion(decision.question)
      localReply(said, decision.question)
    } else {
      localReply(said, decision.say)
    }
    return true
  }

  async function send(text: string) {
    const question = text.trim()
    if (!question) return
    if (nameRef.current) {
      void answerName(question)
      return
    }
    if (addRef.current) {
      void answerAdd(question)
      return
    }
    // Emergencies always reach the safety check; screen commands are handled locally.
    if (screenControlRef.current && precheck(question)?.kind !== 'emergency' && handleScreenCommand(question)) return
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

    const result = await runAgentTurn({ history, userText: question, relay, router: getRouter(), signal: controller.signal })
    if (result.kind === 'cancelled' || turnRef.current?.controller !== controller) return
    turnRef.current = null
    // Emergency and dose turns never reach the model: keep them out of later requests too.
    const prechecked = result.kind === 'emergency' || result.kind === 'dose'
    if (prechecked) {
      setMessages((list) => list.map((m) => (m.id === questionId ? { ...m, local: true } : m)))
    }
    let reply = result.reply
    let silent = result.silent
    if (result.kind === 'model' && addFirstSayRef.current) {
      // A medicine was chosen: the add flow's first question, not the model's words.
      reply = addFirstSayRef.current
      silent = false
      addFirstSayRef.current = null
    } else if (result.kind === 'model') {
      // A change waits for a yes: the user hears the app's own question, whatever the model wrote.
      const confirm = confirmations.deliver()
      if (confirm) {
        if (!reply.includes(confirm)) reply = confirm
        silent = false
        setConfirmQuestion(confirm)
      }
    }
    addMessage({ role: 'assistant', text: reply, local: prechecked })
    // Muted: the text appears, nothing is spoken.
    if (!silent) speakUnlessSilenced(silencedRef, reply)
    setBusy(false)
  }

  // Stop the current turn if the conversation closes mid-answer.
  useEffect(() => () => turnRef.current?.controller.abort(), [])

  // --- Turns: whose turn it is decides whether the microphone is open ---
  const turn = turnState({
    callOn,
    muted,
    // The scanner, the history list, another screen, or the full-screen card reader.
    covered: scan !== null || !enabled || speakerState.readingCard,
    busy,
    speaking: speakerState.speaking,
  })
  /** The current turn, for speech callbacks. */
  const turnNowRef = useRef(turn)
  useLayoutEffect(() => {
    turnNowRef.current = turn
  }, [turn])

  const onInterim = useEffectEvent((text: string) => {
    // No barge-in: what is heard never stops the assistant's speech.
    if (canSend(turnNowRef.current)) setInterim(text)
  })
  const onUtterance = useEffectEvent((text: string) => {
    // Only the user's turn counts: words heard while thinking or speaking are dropped.
    if (!canSend(turnNowRef.current) || speaker.state.speaking || !text.trim()) {
      trace.record('turn: utterance dropped', { turn: turnNowRef.current, text })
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
  /** Opens the microphone only on the user's turn (turns.ts). */
  const gateRef = useRef<MicGate | null>(null)
  useEffect(() => {
    const listener = createCallListener({
      onInterim: (text) => onInterim(text),
      onUtterance: (text) => onUtterance(text),
      onError: (code) => onListenError(code),
      onStateChange: (state, reason) => {
        setListenerState(state)
        setBlockedReason(reason)
      },
    })
    listenerRef.current = listener
    // The microphone opens only on the user's turn, a short pause after speech ends,
    // and closes at once when the assistant thinks or speaks.
    const gate = createMicGate({
      start: () => listener?.start(),
      stop: () => listener?.stop(),
      trace: trace.enabled ? trace.record : undefined,
    })
    gateRef.current = gate
    gate.update(turnNowRef.current)
    return () => {
      gate.dispose()
      listener?.stop()
    }
  }, [])
  useEffect(() => {
    gateRef.current?.update(turn)
  }, [turn])

  // Dev only: why the screen keeps the microphone closed.
  const closedBy = micWanted({ callOn, muted, scanOpen: scan !== null, enabled }).reasons.join(', ')
  useEffect(() => {
    if (import.meta.env?.DEV && closedBy) console.debug(`[mic] stopped by the screen: ${closedBy}`)
  }, [closedBy])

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

  /**
   * "Σταμάτα": stops speech at once, drops the rest of the reply (and a reply
   * still being prepared), and gives the turn back to the user.
   */
  function stopSpeaking() {
    // "Σταμάτα" during the welcome: the whole sequence stops, and neither part plays again this session.
    noteStopped(speakerNow())
    speaker.stop()
    const current = turnRef.current
    if (current) {
      current.controller.abort()
      turnRef.current = null
      setMessages((list) => list.map((m) => (m.id === current.questionId ? { ...m, local: true, interrupted: true } : m)))
    }
    setBusy(false)
    setInterim('')
  }

  /** "Σίγαση": closes the microphone and stops speech; pressed again, opens it. Restarts the call if it was off. */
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
      speaker.stop()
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
    /** Whose turn it is: listening, thinking, speaking, muted or off. */
    turn,
    /** The microphone is listening right now (the user's turn, confirmed by the browser). */
    listening: turn === 'listening' && listenerState === 'listening',
    listenerState,
    /** Why the microphone is blocked, in Greek. */
    blockedReason,
    retryMic,
    toggleMute,
    stopSpeaking,
    /** The name search's current question, while it runs (no scanner). */
    namePrompt,
    /** Stops the name search (the panel was closed). */
    cancelNameSearch,
    endCall,
    confirmQuestion,
    scan,
    closeScan,
  }
}
