// Touch-only dosage editing (chips, steppers, time pickers) over the same
// Regimen fields as the form: dose (text, e.g. "1 δισκίο"), frequency
// (text), slots, times (text, e.g. "08:00, 20:00"), meal, duration, unit.
// Nothing new is stored. Pure module so node:test can run it.

export interface DoseUnit {
  id: string
  /** Shown in the unit menu. */
  label: string
  one: string
  many: string
}

export const DOSE_UNITS: readonly DoseUnit[] = [
  { id: 'tablet', label: 'δισκία', one: 'δισκίο', many: 'δισκία' },
  { id: 'capsule', label: 'κάψουλες', one: 'κάψουλα', many: 'κάψουλες' },
  { id: 'ml', label: 'ml', one: 'ml', many: 'ml' },
  { id: 'mg', label: 'mg', one: 'mg', many: 'mg' },
]

export const FREQUENCIES = ['Κάθε μέρα', 'Κάθε 2 μέρες', 'Όταν χρειάζεται'] as const

export const DOSE_STEP = 0.5
export const DOSE_MIN = 0.5
export const DOSE_MAX = 20
export const DURATION_MAX = 365

export interface Dose {
  amount: number
  unit: string
}

/** "1 δισκίο", "1,5 κάψουλες", "5 ml" → amount and unit; null for any other wording (kept as it is). */
export function parseDose(text: string): Dose | null {
  const match = text.trim().match(/^(\d+(?:[.,]5)?)\s*(δισκ\S*|καψουλ\S*|κάψουλ\S*|ml|mg)$/i)
  if (!match) return null
  const amount = Number(match[1].replace(',', '.'))
  const word = match[2].toLowerCase()
  const unit = word.startsWith('δισκ') ? 'tablet' : word.startsWith('κ') ? 'capsule' : word
  return amount >= DOSE_MIN && amount <= DOSE_MAX ? { amount, unit } : null
}

/** 1 → "1 δισκίο", 2 → "2 δισκία", 1.5 → "1,5 δισκία" (Greek decimal comma). */
export function formatDose({ amount, unit }: Dose): string {
  const def = DOSE_UNITS.find((u) => u.id === unit) ?? DOSE_UNITS[0]
  const number = Number.isInteger(amount) ? String(amount) : String(amount).replace('.', ',')
  return `${number} ${amount === 1 ? def.one : def.many}`
}

/** One stepper press: by 0.5, within 0.5–20. */
export function stepDose(amount: number, direction: 1 | -1): number {
  return Math.min(DOSE_MAX, Math.max(DOSE_MIN, Math.round((amount + direction * DOSE_STEP) * 2) / 2))
}

/** Duration stepper: whole numbers 0–365; 0 means ongoing (stored as an empty duration). */
export function stepDuration(amount: number, direction: 1 | -1): number {
  return Math.min(DURATION_MAX, Math.max(0, Math.round(amount) + direction))
}

export function durationFromText(duration: string): number {
  const n = Number(duration.trim())
  return Number.isInteger(n) && n > 0 ? Math.min(n, DURATION_MAX) : 0
}

export function durationToText(amount: number): string {
  return amount > 0 ? String(amount) : ''
}

/** "08:00, 20:00" → ["08:00", "20:00"]; anything that is not a time is dropped. */
export function parseTimes(times: string | undefined): string[] {
  return (times ?? '').match(/\b([01]\d|2[0-3]):[0-5]\d\b/g) ?? []
}

/** Valid times, in order, without duplicates, as the stored text. */
export function formatTimes(times: readonly string[]): string {
  return [...new Set(times.filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort().join(', ')
}
