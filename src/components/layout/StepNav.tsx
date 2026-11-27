import type { StepId } from '../../types'
import { STEPS } from '../../routing/steps'

interface StepNavProps {
  currentStep: StepId
}

/** Three-step progress navigation. Steps are plain hash links. */
export function StepNav({ currentStep }: StepNavProps) {
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep)

  return (
    <nav className="step-nav" aria-label="Βήματα">
      <ol className="step-nav__list">
        {STEPS.map((step, index) => {
          const state =
            index === currentIndex ? 'current' : index < currentIndex ? 'done' : 'upcoming'
          return (
            <li key={step.id} className={`step-nav__item step-nav__item--${state}`}>
              <a
                className="step-nav__link"
                href={`#${step.id}`}
                aria-current={state === 'current' ? 'step' : undefined}
              >
                <span className="step-nav__number" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="step-nav__label">
                  <span className="visually-hidden">Βήμα {index + 1}: </span>
                  {step.label}
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
