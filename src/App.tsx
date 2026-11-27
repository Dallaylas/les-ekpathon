import { useEffect, useRef } from 'react'
import { AppShell } from './components/layout/AppShell'
import { ProfileStep } from './features/profile/ProfileStep'
import { MedicationStep } from './features/medication/MedicationStep'
import { GuidanceStep } from './features/guidance/GuidanceStep'
import { STEPS } from './routing/steps'
import { useStepRoute } from './routing/useStepRoute'

export default function App() {
  const { step, goTo } = useStepRoute()
  const index = STEPS.findIndex((s) => s.id === step)
  const current = STEPS[index]

  // On step change: scroll to top and move focus to the new heading, so
  // screen-reader and keyboard users land at the start of the new step.
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef(step)
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [step])

  return (
    <AppShell currentStep={step}>
      <h1 ref={headingRef} tabIndex={-1} className="step-title">
        <span className="step-title__eyebrow">
          Βήμα {index + 1} από {STEPS.length}
        </span>
        {current.title}
      </h1>

      {step === 'profile' && <ProfileStep onNext={() => goTo('medication')} />}
      {step === 'medication' && (
        <MedicationStep onBack={() => goTo('profile')} onCreate={() => goTo('card')} />
      )}
      {step === 'card' && <GuidanceStep onBack={() => goTo('medication')} />}
    </AppShell>
  )
}
