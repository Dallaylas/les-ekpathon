import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { RowButton } from '../../components/ui/RowButton'
import { EssenceOrb } from '../../components/visual/EssenceOrb'
import { reducedMotion } from '../../lib/motion'
import {
  createCallListener,
  onceListener,
  speaker,
  speechSupport,
  speechSynth,
  useSpeakerState,
  type CallListener,
  type ListenerState,
} from '../../lib/speech'
import { trace } from '../../lib/debugTrace'
import { navigate } from '../../routing/useRoute'
import { DebugPanel } from './DebugPanel'
import { ECHO_TAIL_MS, isLikelyEcho } from '../agent/echo.ts'
import { INTRO_OPENING, introOwnsSpeech, playsIntro } from '../agent/intro.ts'
import { saveProfile } from '../profile/profileStore'
import { settingsStore, updateSettings, useSettings, type TextSize } from '../settings/settingsStore'
import { readerViewPatch, switchPatch, textSizePatch, textSizeState } from '../settings/settingsList'
import { SwitchRow, TextSizeRow } from '../settings/SettingsRows'
import { chooseOption } from './chooseClient'
import { installFirstTouch, isUnlockOff, prepareForMicrophone, type SpeakHandlers } from './firstTouch'
import { MicIndicator } from './MicIndicator'
import { SPAWN_MS, TAP_TO_START, createOrbTimeline, initialOrbView, type OrbTimeline } from './onboardingOrb'
import {
  BLOCKS,
  BLOCK_SWITCH,
  BLOCKS_TITLE,
  TEXT_SIZE_LABEL,
  TEXT_SIZE_OPTIONS,
  showsTextSize,
  CONTINUE,
  INITIAL,
  NO,
  QUESTIONS,
  SIGHT_CHOICES,
  DESCRIBE_NO,
  DESCRIBE_NO_HINT,
  DESCRIBE_YES,
  VOICE_QUESTION_SPOKEN,
  VOICE_SCREEN,
  YES,
  contextFor,
  decideAnswer,
  micWanted,
  next,
  optionsFor,
  onboardingHighContrast,
  profileFrom,
  questionFor,
  replyThenQuestion,
  routeAfter,
  spokenText,
  visibleBlocks,
  type Action,
  type BlockId,
  type FlowState,
} from './onboardingFlow'
import './onboarding.css'

/** Speech that has not started this long after a touch counts as blocked. */
const SPEECH_START_TIMEOUT_MS = 2000
const TAP_AGAIN = 'Πατήστε ξανά για να ξεκινήσει η φωνή'
/** Test switch ?unlock=off: the first touch speaks nothing and opens the microphone at once. */
const UNLOCK_OFF = typeof window !== 'undefined' && isUnlockOff(window.location.search)

/** Speaks text, reporting start, end and blocks (also when speech is unsupported or silently refused). */
function speakWithEvents(text: string, handlers: SpeakHandlers) {
  if (!speechSupport().synthesis) {
    handlers.onStart()
    handlers.onEnd()
    return
  }
  let started = false
  const timer = window.setTimeout(() => {
    if (!started) handlers.onBlocked()
  }, SPEECH_START_TIMEOUT_MS)
  speaker.speak(text, {
    onStart: () => {
      started = true
      window.clearTimeout(timer)
      handlers.onStart()
    },
    onEnd: handlers.onEnd,
    onBlocked: () => {
      window.clearTimeout(timer)
      handlers.onBlocked()
    },
  })
}

/**
 * First launch, by touch or by voice: 1) voice help, 2) sight (only after
 * "Ναι, θέλω"; "Δεν βλέπω καθόλου" there finishes at once: blind mode, screen
 * described, the assistant opens), 3) the four blocks that set up the profile. The first touch anywhere reads the
 * question and then opens the microphone; spoken answers are understood by
 * the model (/api/choose), and the browser applies only an option from the
 * screen's own list. Spoken text is exactly the visible text.
 */
export function OnboardingScreen({ onHighContrastChange }: { onHighContrastChange: (enabled: boolean) => void }) {
  const [flow, setFlow] = useState<FlowState>(INITIAL)
  const flowRef = useRef(flow)
  const highContrast = onboardingHighContrast(flow)
  useLayoutEffect(() => {
    onHighContrastChange(highContrast)
  }, [highContrast, onHighContrastChange])
  const [readBack, setReadBack] = useState('')
  const [tapAgain, setTapAgain] = useState(false)
  const speakerState = useSpeakerState()
  const settings = useSettings()
  /** "Μέγεθος γραμμάτων" as Ρυθμίσεις shows it: the choice, else the answers' suggestion. */
  const shownTextSize = textSizeState(settings, profileFrom(flow))

  // --- Microphone: real state and what it picks up, for the indicator ---
  const listenerRef = useRef<CallListener | null>(null)
  /** The screen's micOpen, for the trace when something stops the recognition. */
  const micOpenRef = useRef(false)
  const [micState, setMicState] = useState<ListenerState>('idle')
  const [blockedReason, setBlockedReason] = useState<string | null>(null)
  const [heard, setHeardState] = useState('')
  /** Sets or clears the heard text, noting in the debug trace who did it. */
  const setHeard = (text: string, by: string) => {
    trace.record(text ? 'heard: set' : 'heard: cleared', text ? `${by} "${text}"` : by)
    setHeardState(text)
  }
  /** A spoken answer is being understood: further speech waits. */
  const choosing = useRef(false)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)
  useEffect(() => {
    // Not on page load: the screen reader starts at the top by itself.
    if (firstStep.current) firstStep.current = false
    else headingRef.current?.focus()
  }, [flow.step])

  // Which first-touch path runs, for the trace.
  useEffect(() => {
    trace.record('first launch: unlock path', UNLOCK_OFF ? 'off (?unlock=off: no speech on first touch)' : 'on')
  }, [])

  // --- The essence orb: spawn in the middle, greeting on the first tap, then the corner (onboardingOrb.ts) ---
  const [orbView, setOrbView] = useState(() => initialOrbView(reducedMotion()))
  const orbRef = useRef<OrbTimeline | null>(null)
  useEffect(() => {
    const timeline = createOrbTimeline({
      reducedMotion: reducedMotion(),
      setTimer: (callback, ms) => window.setTimeout(callback, ms),
      clearTimer: (id) => window.clearTimeout(id as number),
      onChange: setOrbView,
    })
    orbRef.current = timeline
    timeline.start() // once per mount: the spawn and the hint's timer
    // The first tap anywhere hides the hint (the greeting itself is firstTouch's).
    const tap = () => timeline.tap()
    window.addEventListener('pointerdown', tap, { capture: true, once: true })
    window.addEventListener('keydown', tap, { capture: true, once: true })
    return () => {
      window.removeEventListener('pointerdown', tap, { capture: true })
      window.removeEventListener('keydown', tap, { capture: true })
      timeline.dispose()
      orbRef.current = null
    }
  }, [])
  // A button answered without the greeting: the orb goes to the corner now.
  useEffect(() => {
    if (flow.step !== 'voice') orbRef.current?.skip()
  }, [flow.step])

  /**
   * The greeting "Γειά σας." on the first tap, then the question about voice
   * help, unchanged. The orb speaks with the greeting and moves to the corner
   * when it ends; if speech is blocked or unavailable, after the fallback delay.
   */
  function speakGreetingThenQuestion(handlers: SpeakHandlers) {
    const orb = orbRef.current
    if (!speechSupport().synthesis) {
      orb?.speechFailed()
      handlers.onStart()
      handlers.onEnd()
      return
    }
    speakWithEvents(VOICE_SCREEN.greeting, {
      onStart: () => {
        orb?.greetingStarted()
        handlers.onStart()
      },
      onEnd: () => {
        orb?.greetingEnded()
        // The microphone opens when the question ends, as before (even if it could not be spoken).
        speakWithEvents(VOICE_QUESTION_SPOKEN, { onStart: () => {}, onEnd: handlers.onEnd, onBlocked: handlers.onEnd })
      },
      onBlocked: () => {
        orb?.speechFailed()
        handlers.onBlocked()
      },
    })
  }

  // Stop listening and speaking when first launch ends (but not the welcome finish() just started).
  useEffect(
    () => () => {
      listenerRef.current?.stop()
      if (!introOwnsSpeech({ lastText: speaker.lastText, speaking: speaker.state.speaking, blocked: speaker.state.blocked })) speaker.stop()
    },
    [],
  )

  /** Applies an answer: new state, its effects, and the next screen read aloud. */
  function act(action: Action) {
    const previous = flowRef.current
    trace.record('act', action)
    const result = next(previous, action)
    flowRef.current = result.state
    setFlow(result.state)
    if (result.effects.includes('unlock-speech')) speaker.unlock()
    // First launch ends here without the remaining questions: "Ναι" + "Δεν βλέπω καθόλου"
    // (onboardingFlow.takesBlindShortcut), or blind with the screen described (skipsBlocks).
    if (result.effects.includes('finish')) {
      finish()
      return
    }
    if (action.type !== 'toggle' && action.type !== 'mic-on') {
      setReadBack('')
      setHeard('', `act ${action.type}`)
    }
    if (result.state.step !== previous.step) {
      if (result.state.voice) speaker.speak(spokenText(result.state.step, result.state))
      else speaker.stop()
    }
  }

  function toggle(block: BlockId) {
    act({ type: 'toggle', block })
    const def = BLOCKS.find((b) => b.id === block)!
    const on = flowRef.current.blocks.includes(block)
    // The same switch as in Ρυθμίσεις: written now, so both screens show the same state.
    updateSettings(switchPatch(BLOCK_SWITCH[block], on, settingsStore.get()))
    const text = on ? def.on : def.off
    setReadBack(text)
    if (flowRef.current.voice) speaker.speak(text)
  }

  /** "Μέγεθος γραμμάτων": applies at once (the root size follows the settings), and is read back. */
  function chooseTextSize(size: TextSize) {
    act({ type: 'text-size', size })
    updateSettings(textSizePatch(size))
    const text = `${TEXT_SIZE_LABEL}: ${TEXT_SIZE_OPTIONS.find((o) => o.id === size)!.label}.`
    setReadBack(text)
    if (flowRef.current.voice) speaker.speak(text)
  }

  function finish() {
    const state = flowRef.current
    listenerRef.current?.stop()
    speaker.stop()
    updateSettings({
      assistantMode: state.assistantMode,
      describeScreen: state.describeScreen,
      ...(onboardingHighContrast(state) ? readerViewPatch('enhanced-visibility') : {}),
      // The sight answer, kept for when voice help is switched off and on again in Settings.
      ...(state.assistantMode !== 'off' ? { voiceMode: state.assistantMode, readerView: 'audio' } : {}),
      // Blind: the visual rows were not shown, so a choice made before going back does not count.
      ...(state.assistantMode === 'blind' ? { highContrast: undefined, textSize: undefined } : {}),
    })
    // Voice help on (blind or low-vision), first time: the welcome, then the usual greeting, as one
    // speech call inside this tap, before the navigation. The assistant that opens next sees it
    // playing and does not speak over it; if speech is blocked, "Ενεργοποίηση φωνής" replays it.
    if (playsIntro({ assistantMode: state.assistantMode, introPlayed: settingsStore.get().introPlayed })) {
      speaker.speak(INTRO_OPENING)
      updateSettings({ introPlayed: true })
    }
    navigate(routeAfter(state.assistantMode), { replace: true })
    saveProfile(profileFrom(state)) // last: the app leaves first launch once a profile exists
    orbRef.current?.remove() // only after the save: leaving before it keeps the orb for the next launch
  }

  // --- First touch anywhere on the page: read the question, then open the microphone ---
  const onVoiceScreen = flow.step === 'voice'
  useEffect(() => {
    if (!onVoiceScreen) return
    return installFirstTouch({
      target: window,
      isOnButton: (event) => Boolean((event.target as Element | null)?.closest?.('button')),
      unlock: () => speaker.unlock(),
      speakQuestion: speakGreetingThenQuestion,
      speech: !UNLOCK_OFF,
      // Never on load: iPhone and Chrome block speech until a tap, so the first tap speaks.
      speakOnOpen: false,
      startMicrophone: () => {
        // Only if no button has answered meanwhile ("Όχι" keeps it off).
        if (flowRef.current.step === 'voice') act({ type: 'mic-on' })
      },
      onBlocked: () => setTapAgain(true),
      onStarted: () => setTapAgain(false),
    })
  }, [onVoiceScreen])

  /** The app's own voice picked up by the microphone. */
  const isEcho = (text: string) =>
    performance.now() - speaker.lastSpokeAt < ECHO_TAIL_MS && isLikelyEcho(text, speaker.lastText)

  /** isEcho, with its decision and the speaker's state written to the debug trace. */
  function checkEcho(text: string, kind: 'interim' | 'utterance') {
    const echo = isEcho(text)
    if (trace.enabled) {
      trace.record(`echo: ${kind}`, {
        text,
        echo,
        speaking: speaker.state.speaking,
        msSinceSpoke: Math.round(performance.now() - speaker.lastSpokeAt),
      })
    }
    return echo
  }

  // --- A spoken answer: the model picks an option; the browser applies it ---
  async function understand(transcript: string) {
    if (choosing.current) {
      trace.record('answer: skipped', `another answer is being understood: "${transcript}"`)
      return
    }
    choosing.current = true
    const step = flowRef.current.step
    trace.record('answer: step', step)
    try {
      const state = flowRef.current
      const result = await chooseOption(
        { question: questionFor(step), options: optionsFor(step, state), transcript, context: contextFor(step, state) },
        { trace: trace.enabled ? trace.record : undefined },
      )
      trace.record('answer: result', result)
      if (flowRef.current.step !== step) {
        trace.record('answer: dropped', `screen changed to ${flowRef.current.step}`)
        return // answered by touch meanwhile
      }
      const decision = decideAnswer(step, result, flowRef.current)
      trace.record('answer: decision', decision)
      if (decision.do === 'say') {
        // A question about the screen (or speech not made out): the reply, then the question again.
        speaker.speak(replyThenQuestion(decision.text, step, flowRef.current))
      } else {
        const { action } = decision
        if (action === 'continue') finish()
        else if (action.type === 'toggle') toggle(action.block)
        else if (action.type === 'text-size') chooseTextSize(action.size)
        else act(action)
      }
    } finally {
      choosing.current = false
    }
  }

  // Exactly one listener for all first-launch screens (its id is in the trace).
  const [getListener] = useState(() => onceListener(() => createListener()))

  function createListener(): CallListener | null {
    return createCallListener(
      {
      onInterim: (text) => {
        if (!checkEcho(text, 'interim')) setHeard(text, 'onInterim')
      },
      onUtterance: (text) => {
        if (checkEcho(text, 'utterance')) return
        setHeard(text, 'onUtterance')
        void understand(text)
      },
      onStateChange: (state, reason) => {
        setMicState(state)
        setBlockedReason(reason)
      },
      },
      { traceContext: () => ({ micOpen: micOpenRef.current, step: flowRef.current.step }) },
    )
  }

  // Open while the microphone is on and the app is not speaking, so it never hears itself.
  const micOpen = micWanted(flow, speakerState.speaking)
  useEffect(() => {
    micOpenRef.current = micOpen
    trace.record('mic: micOpen', micOpen)
    if (micOpen) {
      // Speech must be idle first: anything still speaking or queued is cancelled once.
      prepareForMicrophone(speechSynth(), trace.enabled ? trace.record : undefined)
      listenerRef.current = getListener()
      listenerRef.current?.start()
    } else listenerRef.current?.stop()
  }, [micOpen, getListener])

  const back = flow.step === 'voice' ? undefined : () => act({ type: 'back' })
  const indicator = flow.micOn && (
    <MicIndicator
      state={micState}
      speaking={speakerState.speaking}
      heard={heard}
      blockedReason={blockedReason}
      onRetry={() => listenerRef.current?.retry()}
    />
  )
  // Testing only (?debug=1): the trace, under the microphone indicator.
  const debugPanel = trace.enabled && <DebugPanel trace={trace} />
  // The orb, on every first-launch step: decoration only (aria-hidden, no taps, never a live region).
  // The spawn plays once; a step's new frame draws it whole, in the corner.
  const backdrop = orbView.shown ? (
    <EssenceOrb
      className={`onboarding-orb onboarding-orb--${orbView.place}`}
      mode={orbView.mode}
      micStream={null}
      introMs={orbView.spawned ? 0 : SPAWN_MS}
      transparent
    />
  ) : undefined

  if (flow.step === 'blocks') {
    return (
      <MobileShell
        key="blocks"
        backdrop={backdrop}
        header={{ title: BLOCKS_TITLE, onBack: back, headingRef }}
        footer={
          <div className="bottom-bar">
            <RowButton className="row-button--primary" icon={<Icon name="arrowRight" />} title={CONTINUE} onClick={finish} />
          </div>
        }
      >
        <div className="screen">
          {indicator}
          {debugPanel}
          {/* The same rows as Ρυθμίσεις, writing the same settings (BLOCK_SWITCH). */}
          <ul className="onboarding-settings">
            {showsTextSize(flow) && (
              <li>
                <TextSizeRow value={shownTextSize} onChange={chooseTextSize} />
              </li>
            )}
            {visibleBlocks(flow).map((block) => (
              <li key={block.id}>
                <SwitchRow
                  label={block.name}
                  hint={block.text}
                  emoji={block.emoji}
                  image={block.image}
                  voiceId={`setting-${BLOCK_SWITCH[block.id]}`}
                  on={flow.blocks.includes(block.id)}
                  onChange={() => toggle(block.id)}
                />
              </li>
            ))}
          </ul>
          <p className="onboarding-readback" role="status">
            {readBack}
          </p>
        </div>
      </MobileShell>
    )
  }

  // --- Screen 1: greeting, question, "Ναι, θέλω" / "Όχι", caption ---
  if (flow.step === 'voice') {
    return (
      <MobileShell key="voice" backdrop={backdrop}>
        <div className="screen onboarding-question-screen onboarding-voice">
          {indicator}
          {debugPanel}
          {tapAgain && (
            <p className="onboarding-tap-again" role="status">
              {TAP_AGAIN}
            </p>
          )}
          <div className="onboarding-voice__text">
            <h1 ref={headingRef} tabIndex={-1} className="onboarding-voice__title">{VOICE_SCREEN.title}</h1>
            <p className="onboarding-voice__greeting">{VOICE_SCREEN.greeting}</p>
            <p className="onboarding-voice__question" id="voice-question">
              {VOICE_SCREEN.question}
            </p>
            {orbView.hint && <p className="onboarding-tap-hint">{TAP_TO_START}</p>}
          </div>
          <div className="onboarding-voice__buttons" role="group" aria-labelledby="voice-question">
            <RowButton
              className="row-button--primary voice-choice--yes"
              icon={<Icon name="mic" />}
              title={YES}
              onClick={() => act({ type: 'voice-yes' })}
            />
            <RowButton
              className="voice-choice voice-choice--no"
              icon={<Icon name="micOff" />}
              title={NO}
              onClick={() => act({ type: 'voice-no' })}
            />
          </div>
          <p className="field-hint onboarding-voice__caption">{VOICE_SCREEN.caption}</p>
        </div>
      </MobileShell>
    )
  }

  const choices: { label: string; primary?: boolean; hint?: string; onClick: () => void }[] =
    flow.step === 'sight'
        ? SIGHT_CHOICES.map((choice, i) => ({
            label: choice.label,
            primary: i === 0,
            onClick: () => act({ type: 'sight', sight: choice.id }),
          }))
        : [
            { label: DESCRIBE_YES, primary: true, onClick: () => act({ type: 'describe', yes: true }) },
            { label: DESCRIBE_NO, hint: DESCRIBE_NO_HINT, onClick: () => act({ type: 'describe', yes: false }) },
          ]

  const describing = flow.step === 'describe'
  const question = QUESTIONS[flow.step]

  return (
    <MobileShell
      key={flow.step}
      backdrop={backdrop}
      header={{ title: describing ? 'Περιγραφή οθόνης' : question, onBack: back, headingRef }}
    >
      <div className="screen onboarding-question-screen">
        {indicator}
        {debugPanel}
        {describing && <p id="onboarding-describe-question">{question}</p>}
        <div
          className="mode-choice"
          role="group"
          aria-label={describing ? undefined : question}
          aria-labelledby={describing ? 'onboarding-describe-question' : undefined}
        >
          {choices.map((choice, i) => {
            const hintId = choice.hint ? `choice-hint-${flow.step}-${i}` : undefined
            return (
              <div key={choice.label} className="mode-choice__item">
                <Button
                  variant={choice.primary ? 'primary' : 'secondary'}
                  block
                  className="mode-choice__button"
                  aria-describedby={hintId}
                  onClick={choice.onClick}
                >
                  {choice.label}
                </Button>
                {/* The explanation of this answer, announced with it. */}
                {choice.hint && (
                  <p className="field-hint mode-choice__hint" id={hintId}>
                    {choice.hint}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </MobileShell>
  )
}
