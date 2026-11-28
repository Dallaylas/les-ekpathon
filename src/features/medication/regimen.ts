import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'

/** The dosage the doctor prescribed, as the user entered it. */
export interface Regimen {
  /** TIME_SLOTS ids, in the order of TIME_SLOTS. */
  slots: string[]
  dose: string
  /** Optional in records saved before these fields were introduced. */
  frequency?: string
  times?: string
  /** MEAL_RELATIONS id. */
  meal: string | null
  duration: string
  /** DURATION_UNITS id. */
  unit: string
}

export const EMPTY_REGIMEN: Regimen = {
  slots: [],
  dose: '',
  frequency: '',
  times: '',
  meal: null,
  duration: '',
  unit: DURATION_UNITS[0].id,
}

export function regimenDetails(regimen: Regimen) {
  const slots = regimen.slots.map((id) => TIME_SLOTS.find((slot) => slot.id === id)?.label ?? id)
  const meal = MEAL_RELATIONS.find((option) => option.id === regimen.meal)?.label
  const unit = DURATION_UNITS.find((option) => option.id === regimen.unit)?.label.toLowerCase()
  const duration = regimen.duration.trim()

  return [
    { id: 'dose', label: 'Δόση κάθε φορά', value: regimen.dose.trim() },
    { id: 'frequency', label: 'Συχνότητα λήψης', value: regimen.frequency?.trim() },
    { id: 'slots', label: 'Μέρος της ημέρας', value: slots.join(', ') },
    { id: 'times', label: 'Ώρες λήψης', value: regimen.times?.trim() },
    { id: 'meal', label: 'Σχέση με το φαγητό', value: meal },
    { id: 'duration', label: 'Διάρκεια', value: duration && [duration, unit].filter(Boolean).join(' ') },
  ].filter(({ value }) => Boolean(value))
}
