import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Button } from '../../components/ui/Button'
import { createCallListener, speaker, type CallListener, type ListenerState } from '../../lib/speech'
import { MicIndicator } from './MicIndicator'
import { navigate } from '../../routing/useRoute'
import { ECHO_TAIL_MS, isLikelyEcho } from '../agent/echo.ts'
import { saveProfile } from '../profile/profileStore'
import { updateSettings } from '../settings/settingsStore'
import {
  BLOCKS,
  BLOCKS_TITLE,
  CONTINUE,
  INITIAL,
  NO,
  QUESTIONS,
  SIGHT_CHOICES,
  YES,
  matchCommand,
  next,
  profileFrom,
  routeAfter,
  spokenText,
  type Action,
  type BlockId,
  type FlowState,
} from './onboardingFlow'
import './onboarding.css'

/**
 * First launch: 1) voice help, 2) sight (only after "Ναι, θέλω"), with the
 * screen-description question for blind users, 3) the four blocks that set
 * up the profile. Spoken text is exactly the visible text, and nothing is
 * spoken before the user's first tap.
 */
export function OnboardingScreen() {
  const [flow, setFlow] = useState<FlowState>(INITIAL)
  const flowRef = useRef(flow)
  const [readBack, setReadBack] = useState('')
  /** The microphone's real state and what it is picking up, for the indicator. */
  const [micState, setMicState] = useState<ListenerState>('idle')
  const [blockedReason, setBlockedReason] = useState<string | null>(null)
  const [heard, setHeard] = useState('')
  const listenerRef = useRef<CallListener | null>(null)
  /** Screen 1 has been touched once (its question has been read, or a button took over). */
  const [touched, setTouched] = useState(false)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)
  useEffect(() => {
    // Not on page load: the screen reader starts at the top by itself.
    if (firstStep.current) firstStep.current = false
    else headingRef.current?.focus()
  }, [flow.step])

  // Stop listening and speaking when first launch ends.
  useEffect(
    () => () => {
      listenerRef.current?.stop()
      speaker.stop()
    },
    [],
  )

  /** Applies an answer: new state, its effects, and the next screen read aloud (after a tap only). */
  function act(action: Action) {
    const previous = flowRef.current
    const result = next(previous, action)
    flowRef.current = result.state
    setFlow(result.state)
    if (result.effects.includes('start-microphone')) startListening()
    if (action.type !== 'toggle') {
      setReadBack('')
      setHeard('')
    }
    if (result.state.voice && result.state.step !== previous.step) speaker.speak(spokenText(result.state.step, result.state))
    else if (!result.state.voice) speaker.stop()
  }

  function toggle(block: BlockId) {
    act({ type: 'toggle', block })
    const def = BLOCKS.find((b) => b.id === block)!
    const text = flowRef.current.blocks.includes(block) ? def.on : def.off
    setReadBack(text)
    if (flowRef.current.voice) speaker.speak(text)
  }

  function finish() {
    const state = flowRef.current
    listenerRef.current?.stop()
    speaker.stop()
    updateSettings({ assistantMode: state.assistantMode, describeScreen: state.describeScreen })
    navigate(routeAfter(state.assistantMode), { replace: true })
    saveProfile(profileFrom(state)) // last: the app leaves first launch once a profile exists
  }

  /** The app's own voice picked up by the microphone. */
  const isEcho = (text: string) =>
    performance.now() - speaker.lastSpokeAt < ECHO_TAIL_MS && isLikelyEcho(text, speaker.lastText)

  // --- Voice commands on the blocks screen: "συνέχεια" or a block name ---
  function startListening() {
    listenerRef.current ??= createCallListener({
      onInterim: (text) => {
        if (!isEcho(text)) setHeard(text)
      },
      onStateChange: (state, reason) => {
        setMicState(state)
        setBlockedReason(reason)
      },
      onUtterance: (heard) => {
        if (isEcho(heard)) return
        setHeard(heard)
        if (flowRef.current.step !== 'blocks') return
        const command = matchCommand(heard)
        if (command?.type === 'toggle') toggle(command.block)
        else if (command?.type === 'continue') finish()
      },
    })
    listenerRef.current?.start()
  }

  /** Screen 1: the first touch anywhere except a button reads the question. */
  function firstTouch(event: PointerEvent | KeyboardEvent) {
    if (touched || flow.step !== 'voice') return
    setTouched(true)
    if ((event.target as HTMLElement).closest('button')) return // the button speaks (or stays silent) itself
    speaker.speak(spokenText('voice', flow))
  }

  const back = flow.step === 'voice' ? undefined : () => act({ type: 'back' })

  if (flow.step === 'blocks') {
    return (
      <MobileShell
        key="blocks"
        header={<TopBar title={BLOCKS_TITLE} onBack={back} headingRef={headingRef} />}
        footer={
          <div className="bottom-bar">
            <Button variant="primary" block className="onboarding-continue" onClick={finish}>
              {CONTINUE}
            </Button>
          </div>
        }
      >
        <div className="screen">
          {flow.voice && (
            <MicIndicator state={micState} heard={heard} blockedReason={blockedReason} onRetry={() => listenerRef.current?.retry()} />
          )}
          <div className="onboarding-blocks">
            {BLOCKS.map((block) => {
              const on = flow.blocks.includes(block.id)
              return (
                <button
                  key={block.id}
                  type="button"
                  className="onboarding-block"
                  aria-pressed={on}
                  onClick={() => toggle(block.id)}
                >
                  <span className="onboarding-block__name">{block.name}</span>
                  <span className="onboarding-block__text">{block.text}</span>
                </button>
              )
            })}
          </div>
          <p className="onboarding-readback" role="status">
            {readBack}
          </p>
        </div>
      </MobileShell>
    )
  }

  const choices: { label: string; primary?: boolean; onClick: () => void }[] =
    flow.step === 'voice'
      ? [
          { label: YES, primary: true, onClick: () => act({ type: 'voice-yes' }) },
          { label: NO, onClick: () => act({ type: 'voice-no' }) },
        ]
      : flow.step === 'sight'
        ? SIGHT_CHOICES.map((choice, i) => ({
            label: choice.label,
            primary: i === 0,
            onClick: () => act({ type: 'sight', sight: choice.id }),
          }))
        : [
            { label: YES, primary: true, onClick: () => act({ type: 'describe', yes: true }) },
            { label: NO, onClick: () => act({ type: 'describe', yes: false }) },
          ]

  return (
    <MobileShell key={flow.step} header={<TopBar title={QUESTIONS[flow.step]} onBack={back} headingRef={headingRef} />}>
      <div className="screen onboarding-question-screen" onPointerDownCapture={firstTouch} onKeyDownCapture={firstTouch}>
        {flow.voice && (
          <MicIndicator state={micState} heard={heard} blockedReason={blockedReason} onRetry={() => listenerRef.current?.retry()} />
        )}
        <div className="mode-choice" role="group" aria-label={QUESTIONS[flow.step]}>
          {choices.map((choice) => (
            <Button
              key={choice.label}
              variant={choice.primary ? 'primary' : 'secondary'}
              block
              className="mode-choice__button"
              onClick={choice.onClick}
            >
              {choice.label}
            </Button>
          ))}
        </div>
      </div>
    </MobileShell>
  )
}
