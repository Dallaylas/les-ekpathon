// The voice assistant's tools. They run in the browser and call the app's
// existing code; the model only ever sees what these functions return.

import { speaker } from '../../lib/speech'
import { formLabel, packageOptions, strengthLabel, substanceLabel } from '../medicines/format'
import { loadLeaflet, pickPatientLeaflet, sectionText } from '../medicines/leaflet'
import { loadMedicines } from '../medicines/medicineStore'
import { searchMedicines } from '../medicines/search'
import type { Selection } from '../medicines/types'
import { EMPTY_REGIMEN } from '../medication/regimen'
import {
  addSavedMedicine,
  savedMedicinesStore,
  type SavedMedicine,
} from '../myMedicines/savedMedicinesStore'
import type { ToolHandler } from './agent.ts'
import { NOT_COVERED, matchLeaflet } from './leafletQa.ts'
import type { ToolName } from './toolNames.ts'

/** Characters of a leaflet section returned per read_section call. */
export const SECTION_CHUNK = 600

export type ScanOutcome =
  | { status: 'found'; selection: Selection }
  | { status: 'cancelled' }
  | { status: 'search_instead' }
  | { status: 'scan_unavailable' }

export interface ToolContext {
  /** Shows and speaks a message from the assistant while a tool is working. */
  announce: (text: string) => void
  /** Opens the barcode scan screen and resolves when it closes. */
  requestScan: () => Promise<ScanOutcome>
}

const SCAN_INSTRUCTIONS =
  'Ανοίγω την κάμερα. Κρατήστε τη συσκευασία περίπου μία παλάμη μακριά και γυρίστε την αργά, ώστε να βρεθεί το barcode. Θα νιώσετε δόνηση όταν το βρω.'

function summary(saved: SavedMedicine) {
  return {
    id: saved.id,
    brand: saved.medicine.brand,
    strength: strengthLabel(saved.pkg.strength),
    form: formLabel(saved.pkg.form),
  }
}

function findSaved(id: unknown): SavedMedicine | null {
  if (typeof id !== 'string') return null
  return savedMedicinesStore.get().find((s) => s.id === id) ?? null
}

async function patientLeaflet(saved: SavedMedicine) {
  const docs = await loadLeaflet(saved.medicine.leaflet)
  return pickPatientLeaflet(docs, saved.pkg)
}

/** Saves the identified package (dosage left empty: it can be filled in later in normal mode). */
function save(selection: Selection) {
  const existing = savedMedicinesStore.get().find((s) => s.pkg.drug_id === selection.pkg.drug_id)
  if (existing) return { status: 'already_saved', ...summary(existing) }
  const id = addSavedMedicine({
    medicine: selection.medicine,
    pkg: selection.pkg,
    via: selection.via,
    regimen: EMPTY_REGIMEN,
    answers: {},
  })
  return { status: 'added', ...summary(savedMedicinesStore.get().find((s) => s.id === id)!) }
}

export function createAgentTools(ctx: ToolContext): Record<ToolName, ToolHandler> {
  return {
    list_my_medicines() {
      const medicines = savedMedicinesStore.get().map(summary)
      return { count: medicines.length, medicines }
    },

    async search_medicine({ name }) {
      if (typeof name !== 'string' || !name.trim()) return { error: 'missing_name' }
      const db = await loadMedicines()
      const found = searchMedicines(db.medicines, name).slice(0, 5)
      if (found.length === 0) return { result: 'no_match' }
      return {
        result: 'found',
        candidates: found.map((m) => ({ candidate_id: m.id, brand: m.brand, substance: substanceLabel(m) })),
      }
    },

    async add_medicine({ candidate_id }) {
      // Chosen by the user from search_medicine results: never a barcode from the model.
      if (candidate_id !== undefined) {
        const db = await loadMedicines()
        const medicine = db.medicines.find((m) => m.id === candidate_id)
        if (!medicine) return { error: 'unknown_candidate' }
        const options = packageOptions(medicine)
        return {
          ...save({ medicine, pkg: options[0], via: 'search' }),
          other_strengths: options.slice(1).map((o) => strengthLabel(o.strength)),
        }
      }

      if (!navigator.mediaDevices?.getUserMedia) return { status: 'scan_unavailable' }
      ctx.announce(SCAN_INSTRUCTIONS)
      const outcome = await ctx.requestScan()
      if (outcome.status !== 'found') return { status: outcome.status }
      return save(outcome.selection)
    },

    async read_section({ medicine_id, section, from }) {
      const saved = findSaved(medicine_id)
      if (!saved) return { error: 'unknown_medicine', hint: 'call list_my_medicines' }
      const number = Number(section)
      if (!Number.isInteger(number) || number < 1 || number > 7) return { error: 'section_must_be_1_to_7' }
      const doc = await patientLeaflet(saved)
      if (!doc) return { error: 'no_leaflet' }
      const text = sectionText(doc, String(number)).replace(/\s+/g, ' ').trim()
      if (!text) return { error: 'section_not_in_leaflet', section: number }

      const start = Math.max(0, Math.min(Number(from) || 0, text.length))
      let end = Math.min(start + SECTION_CHUNK, text.length)
      // End on a word boundary so speech doesn't stop mid-word.
      if (end < text.length) {
        const space = text.lastIndexOf(' ', end)
        if (space > start + SECTION_CHUNK / 2) end = space
      }
      const more = end < text.length
      return {
        medicine: saved.medicine.brand,
        section: number,
        title: doc.sections.find((s) => s.number === String(number))?.title ?? '',
        text: text.slice(start, end).trim(),
        more,
        ...(more ? { next_from: end } : {}),
      }
    },

    async ask_leaflet({ medicine_id, question }) {
      const saved = findSaved(medicine_id)
      if (!saved) return { error: 'unknown_medicine', hint: 'call list_my_medicines' }
      if (typeof question !== 'string' || !question.trim()) return { error: 'missing_question' }
      const doc = await patientLeaflet(saved)
      if (!doc) return { result: NOT_COVERED }
      const matches = matchLeaflet(doc, question)
      if (matches === NOT_COVERED) return { result: NOT_COVERED }
      return { result: 'found', medicine: saved.medicine.brand, matches }
    },

    playback({ command }) {
      if (command === 'repeat') speaker.repeat()
      else if (command === 'stop') speaker.stop()
      else if (command === 'next') speaker.next()
      else return { error: 'unknown_command' }
      return { ok: true, command }
    },
  }
}
