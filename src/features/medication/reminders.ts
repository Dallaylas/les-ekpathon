// Reminder times for a saved medicine (demo): proposed from the user's own
// saved schedule, one time per part of the day, and editable. Saved with
// the medicine. Nothing here schedules or fires a notification, and no dose
// is involved. Pure module (explicit .ts imports) so node:test can run it.

import { TIME_SLOTS } from '../../data/placeholders.ts'

/** Saved with the medicine (SavedMedicine.reminder). */
export interface ReminderSetting {
  on: boolean
  /** Time per TIME_SLOTS id, "HH:MM"; only the user's changes and the proposals they kept. */
  times: Record<string, string>
}

/** The proposal for each part of the day. */
export const DEFAULT_TIMES: Readonly<Record<string, string>> = {
  morning: '08:00',
  noon: '13:00',
  evening: '20:00',
  night: '22:00',
}

export const REMINDER_NOTE = 'Οι ώρες προτείνονται από το πρόγραμμα που έχετε αποθηκεύσει. Δεν υπολογίζεται δοσολογία.'
export const REMINDER_DEMO = 'Επίδειξη: δεν θα ηχήσει ειδοποίηση.'

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export interface ReminderTime {
  slot: string
  label: string
  time: string
}

/**
 * One time per saved part of the day, in the day's order: the user's saved
 * time if there is one, otherwise the proposal. Taken once a day: one time;
 * twice: two; and so on.
 */
export function reminderTimes(slots: readonly string[], setting?: ReminderSetting | null): ReminderTime[] {
  return TIME_SLOTS.filter((slot) => slots.includes(slot.id)).map((slot) => {
    const saved = setting?.times[slot.id]
    return { slot: slot.id, label: slot.label, time: saved && TIME.test(saved) ? saved : DEFAULT_TIMES[slot.id] }
  })
}

/** The setting after changing one time (an invalid time changes nothing). */
export function withTime(setting: ReminderSetting | undefined, slot: string, time: string): ReminderSetting {
  const current = setting ?? { on: false, times: {} }
  if (!TIME.test(time)) return current
  return { ...current, times: { ...current.times, [slot]: time } }
}

/** The setting after the on/off switch. */
export function withOn(setting: ReminderSetting | undefined, on: boolean): ReminderSetting {
  return { ...(setting ?? { times: {} }), on }
}

/** For the assistant: what it may read out (it cannot change it). */
export function reminderSummary(slots: readonly string[], setting?: ReminderSetting | null) {
  if (!setting?.on) return { on: false }
  return { on: true, times: reminderTimes(slots, setting).map(({ label, time }) => `${label} ${time}`), demo: true }
}
