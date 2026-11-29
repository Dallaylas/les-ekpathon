// The voice assistant's tools. They run in the browser and call the app's
// existing code; the model only ever sees what these functions return.

import { speaker } from '../../lib/speech'
import { formLabel, packageOptions, strengthLabel, substanceLabel } from '../medicines/format'
import { loadLeaflet, pickPatientLeaflet, sectionText } from '../medicines/leaflet'
import { loadMedicines } from '../medicines/medicineStore'
import { searchMedicines } from '../medicines/search'
import { sentenceChunkEnd } from '../medicines/text.ts'
import type { Selection } from '../medicines/types'
import { EMPTY_REGIMEN, type Regimen } from '../medication/regimen'
import {
  addSavedMedicine,
  removeSavedMedicine,
  savedMedicinesStore,
  updateSavedMedicine,
  type SavedMedicine,
} from '../myMedicines/savedMedicinesStore'
import type { ToolHandler } from './agent.ts'
import type { Confirmations } from './confirmation.ts'
import { reminderSummary } from '../medication/reminders.ts'
import { afterScan } from './addByName.ts'
import { createSettingsTools, type AssistantModeSetting, type SettingsChange, type SettingsPatch } from './settingsTools.ts'
import { saveProfile, profileStore } from '../profile/profileStore'
import { settingsStore, updateSettings, type AppSettings } from '../settings/settingsStore'
import { describeRegimen, hasScheduleArgs, parseSchedule } from './schedule.ts'
import { NOT_COVERED, matchLeaflet } from './leafletQa.ts'
import type { ToolName } from './toolNames.ts'
import { createScreenTools } from '../voice/screenTools.ts'
import type { ScreenAction, ScreenCommand } from '../voice/screenActions.ts'

/** About this many characters of a leaflet section per read_section call (cut at a sentence end). */
export const SECTION_CHUNK = 1200

export type ScanOutcome =
  | { status: 'found'; selection: Selection }
  | { status: 'cancelled' }
  | { status: 'search_instead' }
  /** The camera could not be used; `reason` is shown and spoken (Greek). */
  | { status: 'scan_unavailable'; reason?: string }

/** A change to a saved medicine, waiting for the user's spoken yes. (Adding has its own flow: addFlow.ts.) */
export type MedicineChange =
  | { kind: 'schedule'; id: string; regimen: Regimen }
  | { kind: 'remove'; id: string }

/** A destructive screen action (voice control), waiting for the user's spoken yes. */
export type ScreenChange = { kind: 'screen'; command: ScreenCommand }

/** Any change waiting for the user's spoken yes: medicines, settings or a screen action. */
export type PendingChange = MedicineChange | SettingsChange | ScreenChange

export interface ToolContext {
  /** Saved medicine whose card is currently displayed. */
  currentMedicineId: () => string | null
  /** Holds each change until the user confirms it out loud (see confirmation.ts). */
  confirmations: Confirmations<PendingChange>
  /** The voice-help mode, including a change still waiting to apply. */
  assistantMode: () => AssistantModeSetting
  /** Switches voice help; applied once the reply has been spoken, since it can close this assistant. */
  setAssistantMode: (mode: AssistantModeSetting) => void
  /** Shows and speaks a message from the assistant while a tool is working. */
  announce: (text: string) => void
  /** Opens the barcode scan screen and resolves when it closes. */
  requestScan: () => Promise<ScanOutcome>
  /**
   * A medicine was chosen: the browser now asks for the missing details,
   * reads them back and saves on a yes (addFlow.ts). Fields in `given`
   * were already said by the user and are not asked again.
   */
  startAdd: (start: { selection: Selection; name: string; regimen: Regimen; given: (keyof Regimen)[]; duplicate: boolean }) => void
  /** No scanner: the browser asks for the name and searches itself (addByName.ts); `say` is spoken instead of the model's reply. */
  startNameSearch: (say: string) => void
  /** Voice control of the current screen (the bubble only, when "Φωνητικός έλεγχος παντού" is on). */
  screen: {
    enabled: () => boolean
    actions: () => ScreenAction[]
    perform: (command: ScreenCommand) => boolean
  }
}

const SCAN_INSTRUCTIONS =
  'Ανοίγω την κάμερα. Κρατήστε τη συσκευασία περίπου μία παλάμη μακριά και γυρίστε την αργά, ώστε να βρεθεί το barcode. Θα νιώσετε δόνηση όταν το βρω.'

function summary(saved: SavedMedicine) {
  return {
    id: saved.id,
    brand: saved.medicine.brand,
    strength: strengthLabel(saved.pkg.strength),
    form: formLabel(saved.pkg.form),
    // Read-only for the assistant (demo: no notification is sent).
    reminder: reminderSummary(saved.regimen.slots, saved.reminder),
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

const YES_OR_NO = 'Πείτε ναι ή όχι.'

const named = (saved: SavedMedicine) => `${saved.medicine.brand} ${strengthLabel(saved.pkg.strength)}`.trim()

/** The tool result while a change waits for the user's answer. The screen speaks the question. */
function confirmationNeeded(question: string, then: string, extra: Record<string, unknown> = {}) {
  return { status: 'confirmation_needed', question, ...extra, then }
}

function findByPackage(selection: Selection) {
  return savedMedicinesStore.get().find((s) =>
    s.pkg.drug_id === selection.pkg.drug_id ||
    (selection.pkg.barcode !== null && s.pkg.barcode === selection.pkg.barcode),
  ) ?? null
}

/** Whether this package is already in the user's medicines. */
export function isAlreadySaved(selection: Selection): boolean {
  return findByPackage(selection) !== null
}

/** Saves a medicine approved in the add flow, with the same shape the form saves. Reminders were not asked: off. */
export function saveAddedMedicine(selection: Selection, regimen: Regimen, answers: Record<string, string>): string {
  return addSavedMedicine({ medicine: selection.medicine, pkg: selection.pkg, via: selection.via, regimen, answers, reminder: { on: false, times: {} } })
}

/** Sets or removes the profile's vision need (text size). The other needs are never changed here. */
function setVisionLevel(level: 0 | 1 | 2 | 3) {
  const profile = profileStore.get()
  if (!profile) return
  const { vision: _vision, ...others } = profile.needs
  saveProfile({ needs: level ? { ...others, vision: level } : others })
}

export function createAgentTools(ctx: ToolContext): Record<ToolName, ToolHandler> {
  const settingsTools = createSettingsTools<PendingChange>({
    confirmations: ctx.confirmations,
    read: () => {
      const settings = settingsStore.get()
      return {
        card_mode: settings.cardMode,
        vibrate: settings.vibrate,
        assistant_mode: ctx.assistantMode(),
        vision_level: profileStore.get()?.needs.vision ?? 0,
      }
    },
    write: (patch: SettingsPatch) => {
      const app: Partial<AppSettings> = {}
      if (patch.card_mode !== undefined) app.cardMode = patch.card_mode
      if (patch.vibrate !== undefined) app.vibrate = patch.vibrate
      if (Object.keys(app).length) updateSettings(app)
      if (patch.vision_level !== undefined) {
        setVisionLevel(patch.vision_level)
        // The vision level decides text size and contrast again (not the Settings switches).
        updateSettings({ textSize: undefined, highContrast: undefined })
      }
      if (patch.assistant_mode !== undefined) ctx.setAssistantMode(patch.assistant_mode)
    },
  })

  const screenTools = createScreenTools<PendingChange>({
    confirmations: ctx.confirmations,
    ...ctx.screen,
    wrap: (command) => ({ kind: 'screen', command }),
    unwrap: (change) => (change.kind === 'screen' ? change.command : null),
  })

  return {
    ...settingsTools,
    ...screenTools,

    list_my_medicines() {
      const medicines = savedMedicinesStore.get().map(summary)
      const current = ctx.currentMedicineId()
      const currentMedicineId = medicines.find(({ id }) => id === current)?.id
      return { count: medicines.length, medicines, ...(currentMedicineId ? { current_medicine_id: currentMedicineId } : {}) }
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

    async add_medicine(args) {
      const { candidate_id, package_id } = args
      const parsed = parseSchedule(args)
      if ('error' in parsed) return parsed

      let selection: Selection
      if (candidate_id !== undefined) {
        // Chosen by the user from search_medicine results: never a barcode from the model.
        const db = await loadMedicines()
        const medicine = db.medicines.find((m) => m.id === candidate_id)
        if (!medicine) return { error: 'unknown_candidate' }
        const options = packageOptions(medicine)
        // Several strengths or forms: the user picks the package; never assumed.
        if (package_id === undefined && options.length > 1) {
          return {
            status: 'choose_package',
            candidate_id,
            packages: options.map((pkg) => ({
              package_id: pkg.drug_id,
              strength: strengthLabel(pkg.strength),
              form: formLabel(pkg.form),
            })),
          }
        }
        const pkg = package_id === undefined ? options[0] : options.find((p) => p.drug_id === package_id)
        if (!pkg) return { error: 'unknown_package' }
        selection = { medicine, pkg, via: 'search' }
      } else {
        let outcome: ScanOutcome = { status: 'scan_unavailable' }
        if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
          ctx.announce(SCAN_INSTRUCTIONS)
          outcome = await ctx.requestScan()
        }
        // Why the camera failed, shown and spoken (Greek).
        if (outcome.status === 'scan_unavailable' && outcome.reason) ctx.announce(outcome.reason)
        // No camera, or "search instead": the name search, never "cannot add".
        const next = afterScan(outcome)
        if (next.kind === 'cancelled') return { status: 'cancelled' }
        if (next.kind === 'name_search') {
          ctx.startNameSearch(next.say)
          return {
            status: 'name_needed',
            say: next.say,
            note: 'The app now asks for the name and searches the database itself. Say exactly the "say" text and nothing else. Never say that a medicine cannot be added.',
          }
        }
        selection = next.selection
      }

      // From here the browser owns the flow: questions, read-back and the save on a yes.
      const name = `${selection.medicine.brand} ${strengthLabel(selection.pkg.strength)}`.trim()
      ctx.startAdd({
        selection,
        name,
        regimen: { ...EMPTY_REGIMEN, ...parsed.patch },
        given: Object.keys(parsed.patch) as (keyof Regimen)[],
        duplicate: isAlreadySaved(selection),
      })
      return {
        status: 'details_needed',
        medicine: name,
        note: 'The app now asks the user only for the times and the dose, reads them back and saves only on their yes. Do not ask anything yourself, not the meal, the duration or any other detail.',
      }
    },

    set_schedule(args) {
      const saved = findSaved(args.medicine_id)
      if (!saved) return { error: 'unknown_medicine', hint: 'call list_my_medicines' }
      const parsed = parseSchedule(args)
      if ('error' in parsed) return parsed
      if (!hasScheduleArgs(args)) return { error: 'nothing_to_change' }

      const regimen = { ...saved.regimen, ...parsed.patch }
      const question = `Να αποθηκεύσω για το ${named(saved)}: ${describeRegimen(regimen)}; ${YES_OR_NO}`
      const change = ctx.confirmations.request(`schedule:${saved.id}`, question, { kind: 'schedule', id: saved.id, regimen })
      if (!change.approved) {
        return confirmationNeeded(question, 'If the user says yes, call set_schedule again for this medicine_id.')
      }
      if (change.action.kind !== 'schedule') return { error: 'not_confirmed' }
      updateSavedMedicine(saved.id, { regimen: change.action.regimen })
      return { status: 'saved', medicine: named(saved), schedule: describeRegimen(change.action.regimen) }
    },

    remove_medicine({ medicine_id, confirmed }) {
      const saved = findSaved(medicine_id)
      if (!saved) return { error: 'unknown_medicine', hint: 'call list_my_medicines' }
      const question = `Να αφαιρέσω το ${named(saved)} από τα φάρμακά σας; ${YES_OR_NO}`
      const target = `remove:${saved.id}`
      const action: MedicineChange = { kind: 'remove', id: saved.id }
      // confirmed: true counts only if the user said yes to this question in their last message.
      const change =
        confirmed === true
          ? ctx.confirmations.request(target, question, action)
          : ctx.confirmations.ask(target, question, action)
      if (!change.approved) {
        return confirmationNeeded(
          question,
          'If the user says yes, call remove_medicine again with confirmed: true.',
          confirmed === true ? { error: 'user_has_not_confirmed' } : {},
        )
      }
      removeSavedMedicine(saved.id)
      return { status: 'removed', medicine: named(saved) }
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
      // Ends at a sentence boundary so no chunk stops mid-sentence.
      const end = sentenceChunkEnd(text, start, SECTION_CHUNK)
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
