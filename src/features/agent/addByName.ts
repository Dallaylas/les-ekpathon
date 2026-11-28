// Adding a medicine when the scanner cannot be used: the browser asks for
// the name, searches the database itself, asks which medicine or strength
// if there is more than one, and then hands the chosen package to the
// details flow (addFlow.ts). The assistant never says it cannot add a
// medicine. Pure module (explicit .ts imports) so node:test can run it.

import { packageOptions, strengthLabel, formLabel } from '../medicines/format.ts'
import { searchMedicines } from '../medicines/search.ts'
import type { Medicine, MedicinePackage, Selection } from '../medicines/types'
import type { FieldQuestion } from './addFlow.ts'

/** Said (and shown) when the camera did not open: exactly this, never "I cannot add". */
export const CAMERA_FAILED_SAY = 'Δεν άνοιξε η κάμερα. Πείτε το όνομα του φαρμάκου.'
export const ASK_NAME = 'Πείτε το όνομα του φαρμάκου.'
export const NOT_FOUND = 'Δεν βρήκα φάρμακο με αυτό το όνομα. Πείτε το όνομα ξανά, όπως γράφεται στη συσκευασία.'

/** Camera failures, in Greek, shown and spoken in the scan panel. */
export const CAMERA_REASONS: Record<string, string> = {
  denied: 'Δεν δόθηκε άδεια για την κάμερα.',
  unavailable: 'Δεν βρέθηκε κάμερα σε αυτή τη συσκευή.',
  error: 'Η κάμερα δεν άνοιξε.',
}

export type ScanResult =
  | { status: 'found'; selection: Selection }
  | { status: 'cancelled' }
  | { status: 'search_instead' }
  | { status: 'scan_unavailable'; reason?: string }

/**
 * What add_medicine does after the scanner closed: a found package goes on;
 * no camera (or "search instead") goes to the name search, never to "cannot add".
 */
export function afterScan(result: ScanResult):
  | { kind: 'selected'; selection: Selection }
  | { kind: 'name_search'; say: string }
  | { kind: 'cancelled' } {
  if (result.status === 'found') return { kind: 'selected', selection: result.selection }
  if (result.status === 'cancelled') return { kind: 'cancelled' }
  return { kind: 'name_search', say: result.status === 'scan_unavailable' ? CAMERA_FAILED_SAY : ASK_NAME }
}

export interface NameSearchState {
  stage: 'name' | 'candidate' | 'package' | 'done'
  candidates: Medicine[]
  medicine: Medicine | null
}

export const START_NAME_SEARCH: NameSearchState = { stage: 'name', candidates: [], medicine: null }

export interface NameStep {
  state: NameSearchState
  say: string
  /** Present once a package is chosen: start the details flow with it. */
  selection?: Selection
}

/** The question for the current stage (candidate or package choice), for fieldClient.interpretField. */
export function nameQuestion(state: NameSearchState): FieldQuestion | null {
  if (state.stage === 'candidate') {
    const text = `Βρήκα: ${state.candidates.map((m) => m.brand).join(', ')}. Ποιο από αυτά;`
    return {
      field: 'confirm',
      text,
      prompt: 'Ποιο φάρμακο;',
      kind: 'options',
      options: state.candidates.map((m) => ({ id: m.id, label: m.brand })),
    }
  }
  if (state.stage === 'package' && state.medicine) {
    const options = packageOptions(state.medicine).slice(0, 6)
    const labels = options.map((p) => packageLabelShort(p))
    return {
      field: 'confirm',
      text: `Το ${state.medicine.brand} υπάρχει σε: ${labels.join(', ')}. Ποιο έχετε;`,
      prompt: 'Ποια περιεκτικότητα έχετε;',
      kind: 'options',
      options: options.map((p, i) => ({ id: p.drug_id, label: labels[i] })),
    }
  }
  return null
}

function packageLabelShort(pkg: MedicinePackage): string {
  return [strengthLabel(pkg.strength), formLabel(pkg.form)].filter(Boolean).join(' ')
}

/** A medicine was found: one package goes straight on; several are asked about. */
function chooseMedicine(medicine: Medicine): NameStep {
  const options = packageOptions(medicine)
  if (options.length === 1) {
    return { state: { ...START_NAME_SEARCH, stage: 'done', medicine }, say: '', selection: { medicine, pkg: options[0], via: 'search' } }
  }
  const state: NameSearchState = { stage: 'package', candidates: [], medicine }
  return { state, say: nameQuestion(state)!.text }
}

/** The spoken (or typed) name: searched in the database by the browser. */
export function searchByName(medicines: readonly Medicine[], spoken: string): NameStep {
  const found = searchMedicines([...medicines], spoken).slice(0, 5)
  if (found.length === 0) return { state: START_NAME_SEARCH, say: NOT_FOUND }
  if (found.length === 1) return chooseMedicine(found[0])
  const state: NameSearchState = { stage: 'candidate', candidates: found, medicine: null }
  return { state, say: nameQuestion(state)!.text }
}

/** The understood choice for the candidate or package question (an option id, or null). */
export function chooseOption(state: NameSearchState, id: unknown): NameStep {
  const question = nameQuestion(state)
  if (!question || typeof id !== 'string' || !question.options.some((o) => o.id === id)) {
    return { state, say: question ? `Δεν το κατάλαβα. ${question.text}` : ASK_NAME }
  }
  if (state.stage === 'candidate') return chooseMedicine(state.candidates.find((m) => m.id === id)!)
  const pkg = packageOptions(state.medicine!).find((p) => p.drug_id === id)!
  return { state: { ...state, stage: 'done' }, say: '', selection: { medicine: state.medicine!, pkg, via: 'search' } }
}
