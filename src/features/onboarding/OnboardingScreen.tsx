import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { Button } from '../../components/ui/Button'
import { speaker } from '../../lib/speech'
import { ProfileEditor } from '../profile/ProfileEditor'
import { saveProfile } from '../profile/profileStore'
import { settingsStore, updateSettings, type AssistantMode } from '../settings/settingsStore'
import { navigate } from '../../routing/useRoute'
import type { Intensity, Profile } from '../../types'
import './onboarding.css'

type Step = 'voice' | 'sight' | 'needs'

const VOICE_QUESTION = 'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;'
const SIGHT_QUESTION = 'Βλέπετε καθόλου;'

/** What is read aloud on each question screen, once speech is allowed. */
const SPOKEN: Record<Exclude<Step, 'needs'>, string> = {
  voice: `${VOICE_QUESTION} Πατήστε «Ναι, θέλω» ή «Όχι, τώρα όχι».`,
  sight: `${SIGHT_QUESTION} Πατήστε «Καθόλου» αν δεν βλέπετε, ή «Λίγο» αν βλέπετε λίγο.`,
}

/** Asks for the microphone inside the tap, so the browser shows its prompt now; the stream is closed at once. */
function prepareMicrophone() {
  navigator.mediaDevices
    ?.getUserMedia?.({ audio: true })
    .then((stream) => stream.getTracks().forEach((track) => track.stop()))
    .catch(() => {
      // Refused or no microphone: the assistant falls back to typing.
    })
}

/**
 * First launch only: 1) voice help, yes or no; 2) if yes, how much the user
 * sees, which sets the assistant mode and a starting vision level; 3) the
 * profile form, built once (later changes go through Profile).
 */
export function OnboardingScreen() {
  const [draft, setDraft] = useState<Profile>({ needs: {} })
  const [step, setStep] = useState<Step>('voice')
  /** Speech was started from a tap, so the browser allows it from now on. */
  const speechReady = useRef(false)
  /** The vision level set by the sight question, to undo it if the user goes back and says no. */
  const presetVision = useRef<Intensity | null>(null)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstStep = useRef(true)
  useEffect(() => {
    // Not on page load: the screen reader starts at the top by itself.
    if (firstStep.current) firstStep.current = false
    else headingRef.current?.focus()
  }, [step])

  // Stop reading a question when the screen changes or closes.
  useEffect(() => () => speaker.stop(), [])

  function go(next: Step) {
    setStep(next)
    if (next === 'needs') speaker.stop()
    else if (speechReady.current) speaker.speak(SPOKEN[next])
  }

  function wantVoice() {
    // Inside the tap: browsers allow speech and the microphone prompt only after one.
    speechReady.current = true
    prepareMicrophone()
    go('sight')
  }

  function noVoice() {
    updateSettings({ assistantMode: 'off' })
    if (presetVision.current !== null && draft.needs.vision === presetVision.current) {
      const { vision: _vision, ...needs } = draft.needs
      setDraft({ needs })
    }
    presetVision.current = null
    go('needs')
  }

  function chooseSight(mode: Extract<AssistantMode, 'blind' | 'low-vision'>, vision: Intensity) {
    updateSettings({ assistantMode: mode })
    presetVision.current = vision
    setDraft((d) => ({ needs: { ...d.needs, vision } }))
    go('needs')
  }

  function finish() {
    saveProfile(draft)
    // Blind: the full-page assistant. Low vision or off: home (with the bubble in low-vision mode).
    navigate(settingsStore.get().assistantMode === 'blind' ? 'agent' : 'medicines', { replace: true })
  }

  if (step === 'voice') {
    return (
      <QuestionScreen
        key="voice"
        title="Φωνητική βοήθεια"
        question={VOICE_QUESTION}
        headingRef={headingRef}
        choices={[
          {
            label: 'Ναι, θέλω',
            hint: 'Η εφαρμογή θα σας μιλά και θα σας ακούει. Ίσως σας ζητηθεί άδεια για το μικρόφωνο.',
            primary: true,
            onClick: wantVoice,
          },
          { label: 'Όχι, τώρα όχι', hint: 'Μπορείτε να το ενεργοποιήσετε αργότερα από το Προφίλ.', onClick: noVoice },
        ]}
      />
    )
  }

  if (step === 'sight') {
    return (
      <QuestionScreen
        key="sight"
        title="Φωνητική βοήθεια"
        question={SIGHT_QUESTION}
        headingRef={headingRef}
        onBack={() => go('voice')}
        choices={[
          {
            label: 'Καθόλου',
            hint: 'Η εφαρμογή ανοίγει με τον φωνητικό βοηθό σε όλη την οθόνη.',
            primary: true,
            onClick: () => chooseSight('blind', 3),
          },
          {
            label: 'Λίγο',
            hint: 'Ένα μεγάλο κουμπί «Βοηθός» μένει πάνω από την εφαρμογή και σας ακούει.',
            onClick: () => chooseSight('low-vision', 2),
          },
        ]}
      />
    )
  }

  return (
    <MobileShell
      key="needs"
      header={
        <TopBar
          title="Καλώς ήρθατε"
          headingRef={headingRef}
          onBack={() => go(settingsStore.get().assistantMode === 'off' ? 'voice' : 'sight')}
        />
      }
      footer={
        <div className="bottom-bar">
          <Button variant="primary" block onClick={finish}>
            Συνέχεια
          </Button>
        </div>
      }
    >
      <div className="screen">
        <p className="screen__intro">
          Πείτε μας τι σας δυσκολεύει, μία φορά. Η εφαρμογή θα προσαρμόζεται αυτόματα κάθε φορά
          που την ανοίγετε. Μπορείτε να το αλλάξετε αργότερα από το Προφίλ.
        </p>
        <ProfileEditor profile={draft} onChange={setDraft} />
        <Disclaimer />
      </div>
    </MobileShell>
  )
}

interface Choice {
  label: string
  hint: string
  primary?: boolean
  onClick: () => void
}

/** One question with two large answer buttons, each with a short explanation under it. */
function QuestionScreen({
  title,
  question,
  choices,
  headingRef,
  onBack,
}: {
  title: string
  question: string
  choices: Choice[]
  headingRef: Ref<HTMLHeadingElement>
  onBack?: () => void
}) {
  const id = useId()
  return (
    <MobileShell header={<TopBar title={title} onBack={onBack} headingRef={headingRef} />}>
      <div className="screen">
        <p className="onboarding-question" id={`${id}-q`}>
          {question}
        </p>
        <div className="mode-choice" role="group" aria-labelledby={`${id}-q`}>
          {choices.map((choice, i) => (
            <div key={choice.label} className="mode-choice__item">
              <Button
                variant={choice.primary ? 'primary' : 'secondary'}
                block
                className="mode-choice__button"
                aria-describedby={`${id}-h${i}`}
                onClick={choice.onClick}
              >
                {choice.label}
              </Button>
              <p className="field-hint" id={`${id}-h${i}`}>
                {choice.hint}
              </p>
            </div>
          ))}
        </div>
      </div>
    </MobileShell>
  )
}
