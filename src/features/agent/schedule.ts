// Schedule arguments from the voice assistant's tools (set_schedule and
// add_medicine): validation, and the spoken Greek description used in the
// confirmation question. Pure module (explicit .ts imports) so node:test can run it.
//
// The values are recorded as the user says their prescription or pharmacist
// gave them. Nothing here suggests, changes or calculates a dose.

import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders.ts'
import type { Regimen } from '../medication/regimen'

export const MAX_DOSE_CHARS = 60

const SLOT_IDS = TIME_SLOTS.map((s) => s.id)
const MEAL_IDS = MEAL_RELATIONS.map((m) => m.id)
const UNIT_IDS = DURATION_UNITS.map((u) => u.id)
const SCHEDULE_KEYS = ['slots', 'meal', 'duration', 'unit'] as const
const TEXT_SCHEDULE_KEYS = ['dose', 'times', 'frequency'] as const

export type SchedulePatch = Partial<Regimen>

/** Whether the tool call carries any schedule field. */
export function hasScheduleArgs(args: Record<string, unknown>): boolean {
  return [...SCHEDULE_KEYS, ...TEXT_SCHEDULE_KEYS].some((key) => args[key] !== undefined)
}

/**
 * Checks the schedule fields of a tool call. Only the fields present are
 * returned, so a call can change one field and keep the rest.
 */
export function parseSchedule(args: Record<string, unknown>): { patch: SchedulePatch } | { error: string } {
  const patch: SchedulePatch = {}

  if (args.slots !== undefined) {
    const slots = args.slots
    if (!Array.isArray(slots) || !slots.every((s) => typeof s === 'string' && SLOT_IDS.includes(s))) {
      return { error: 'slots_must_be_morning_noon_evening_night' }
    }
    patch.slots = SLOT_IDS.filter((id) => slots.includes(id))
  }

  for (const key of TEXT_SCHEDULE_KEYS) {
    const value = args[key]
    if (value === undefined) continue
    if (typeof value !== 'string') return { error: `${key}_must_be_text` }
    const text = value.replace(/\s+/g, ' ').trim()
    if (text.length > MAX_DOSE_CHARS) return { error: `${key}_max_${MAX_DOSE_CHARS}_characters` }
    patch[key] = text
  }

  if (args.meal !== undefined) {
    if (args.meal !== null && (typeof args.meal !== 'string' || !MEAL_IDS.includes(args.meal))) {
      return { error: 'meal_must_be_before_with_after_any_or_null' }
    }
    patch.meal = args.meal
  }

  if (args.duration !== undefined) {
    const raw = typeof args.duration === 'number' ? String(args.duration) : args.duration
    if (typeof raw !== 'string' || !/^\d{0,3}$/.test(raw.trim())) return { error: 'duration_must_be_a_number_or_empty' }
    const duration = raw.trim().replace(/^0+(?=\d)/, '')
    if (duration === '0') return { error: 'duration_must_be_a_number_or_empty' }
    patch.duration = duration
  }

  if (args.unit !== undefined) {
    if (typeof args.unit !== 'string' || !UNIT_IDS.includes(args.unit)) return { error: 'unit_must_be_days_weeks_months' }
    patch.unit = args.unit
  }

  return { patch }
}

const MEAL_SPOKEN: Record<string, string> = {
  before: 'πριν το φαγητό',
  with: 'με το φαγητό',
  after: 'μετά το φαγητό',
  any: 'ανεξάρτητα από το φαγητό',
}

const UNIT_SPOKEN: Record<string, [one: string, many: string]> = {
  days: ['ημέρα', 'ημέρες'],
  weeks: ['εβδομάδα', 'εβδομάδες'],
  months: ['μήνα', 'μήνες'],
}

function joinGreek(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} και ${items.at(-1)}`
}

/** The schedule in spoken Greek: "1 δισκίο, πρωί και βράδυ, μετά το φαγητό, για 30 ημέρες". */
export function describeRegimen(regimen: Regimen): string {
  const parts: string[] = []
  if (regimen.dose.trim()) parts.push(regimen.dose.trim())
  const slots = TIME_SLOTS.filter((s) => regimen.slots.includes(s.id)).map((s) => s.label.toLowerCase())
  if (slots.length) parts.push(joinGreek(slots))
  if (regimen.times?.trim()) parts.push(regimen.times.trim())
  if (regimen.frequency?.trim()) parts.push(regimen.frequency.trim())
  if (regimen.meal && MEAL_SPOKEN[regimen.meal]) parts.push(MEAL_SPOKEN[regimen.meal])
  if (regimen.duration.trim()) {
    const [one, many] = UNIT_SPOKEN[regimen.unit] ?? UNIT_SPOKEN.days
    parts.push(`για ${regimen.duration} ${regimen.duration === '1' ? one : many}`)
  }
  return parts.length ? parts.join(', ') : 'χωρίς δοσολογία'
}
