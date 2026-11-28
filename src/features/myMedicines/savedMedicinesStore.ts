import { createLocalStore } from '../../lib/localStore'
import type { Medicine, MedicinePackage, Selection } from '../medicines/types'
import type { Regimen } from '../medication/regimen'
import type { ReminderSetting } from '../medication/reminders'

/**
 * A medicine the user added. Keeps a copy of its database entry, so the list
 * and card work without reloading the database (the leaflet text is still
 * fetched when the card opens).
 */
export interface SavedMedicine {
  id: string
  medicine: Medicine
  pkg: MedicinePackage
  /** How it was identified. */
  via: Selection['via']
  regimen: Regimen
  /** Answers to MEDICINE_QUESTIONS, by question id. */
  answers: Record<string, string>
  /** ISO date-time. */
  savedAt: string
  /** Reminder times (demo: no notification is ever scheduled). */
  reminder?: ReminderSetting
}

function isSaved(item: unknown): item is SavedMedicine {
  if (typeof item !== 'object' || item === null) return false
  const s = item as Partial<SavedMedicine>
  return (
    typeof s.id === 'string' &&
    typeof s.medicine?.brand === 'string' &&
    Array.isArray(s.medicine.packages) &&
    typeof s.pkg?.drug_id === 'string' &&
    typeof s.regimen === 'object' &&
    s.regimen !== null &&
    Array.isArray(s.regimen.slots)
  )
}

function parse(data: unknown): SavedMedicine[] | null {
  return Array.isArray(data) ? data.filter(isSaved).map((s) => ({ ...s, answers: s.answers ?? {} })) : null
}

const EMPTY: SavedMedicine[] = []

export const savedMedicinesStore = createLocalStore<SavedMedicine[]>(
  'clearmed-icf.medicines.v1',
  parse,
  EMPTY,
)

export const useSavedMedicines = () => savedMedicinesStore.use()

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Saves a new medicine (newest first) and returns its id. */
export function addSavedMedicine(entry: Omit<SavedMedicine, 'id' | 'savedAt'>): string {
  const saved: SavedMedicine = { ...entry, id: newId(), savedAt: new Date().toISOString() }
  savedMedicinesStore.set([saved, ...savedMedicinesStore.get()])
  return saved.id
}

/** Changes fields of a saved medicine (e.g. its regimen). */
export function updateSavedMedicine(id: string, patch: Partial<Omit<SavedMedicine, 'id' | 'savedAt'>>) {
  savedMedicinesStore.set(savedMedicinesStore.get().map((s) => (s.id === id ? { ...s, ...patch } : s)))
}

export function removeSavedMedicine(id: string) {
  savedMedicinesStore.set(savedMedicinesStore.get().filter((s) => s.id !== id))
}
