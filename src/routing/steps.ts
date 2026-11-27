import type { Step, StepId } from '../types'

export const STEPS: readonly Step[] = [
  { id: 'profile', label: 'Προφίλ', title: 'Προφίλ λειτουργικότητας (ICF)' },
  { id: 'medication', label: 'Φάρμακο', title: 'Φάρμακο και δοσολογία' },
  { id: 'card', label: 'Κάρτα', title: 'Η κάρτα οδηγιών σας' },
]

export const DEFAULT_STEP: StepId = 'profile'

export function isStepId(value: string): value is StepId {
  return STEPS.some((step) => step.id === value)
}
