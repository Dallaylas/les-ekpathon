import { DURATION_UNITS } from '../../data/placeholders'

/** The dosage the doctor prescribed, as the user entered it. */
export interface Regimen {
  /** TIME_SLOTS ids, in the order of TIME_SLOTS. */
  slots: string[]
  dose: string
  /** MEAL_RELATIONS id. */
  meal: string | null
  duration: string
  /** DURATION_UNITS id. */
  unit: string
}

export const EMPTY_REGIMEN: Regimen = {
  slots: [],
  dose: '',
  meal: null,
  duration: '',
  unit: DURATION_UNITS[0].id,
}
