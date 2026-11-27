export type StepId = 'profile' | 'medication' | 'card'

export interface Step {
  id: StepId
  /** Short label for the step navigation. */
  label: string
  /** Page heading for the step. */
  title: string
}

export interface Option {
  id: string
  label: string
}

export interface NeedOption extends Option {
  description: string
}

export interface SampleMedication {
  id: string
  name: string
  strength: string
  form: string
}

export interface ScanOption extends Option {
  description: string
}
