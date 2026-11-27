import { useSyncExternalStore } from 'react'
import type { StepId } from '../types'
import { DEFAULT_STEP, isStepId } from './steps'

// Hash routing (#profile, #medication, #card): no router dependency, and the
// browser back button moves between steps.

function readStep(): StepId {
  const hash = window.location.hash.slice(1)
  return isStepId(hash) ? hash : DEFAULT_STEP
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useStepRoute() {
  const step = useSyncExternalStore(subscribe, readStep, () => DEFAULT_STEP)
  const goTo = (id: StepId) => {
    window.location.hash = id
  }
  return { step, goTo }
}
