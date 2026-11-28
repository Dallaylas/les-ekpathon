// The settings screen as data: the on/off switches and the three-step text
// size, in a fixed order, what each shows (from the settings and the
// profile) and what it writes, and how text size and high contrast reach
// the page. The profile's needs
// are not edited here. Pure module (type-only imports) so node:test can run it.

import type { AppSettings, TextSize } from './settingsStore'
import type { Profile } from '../../types'
import type { ReaderViewId } from '../guidance/readerView'

export type SwitchId = 'voice' | 'voiceControl' | 'highContrast' | 'screenReader' | 'easyInteraction' | 'easyRead' | 'simpleCard' | 'vibrate'

export interface SwitchDef {
  id: SwitchId
  label: string
  hint: string
  /** Shown before the label; decoration only (aria-hidden). */
  emoji?: string
}

/** The on/off switches. */
export const SWITCHES: readonly SwitchDef[] = [
  { id: 'voice', label: 'Φωνητική βοήθεια', hint: 'Η εφαρμογή σας ακούει και σας μιλά.' },
  {
    id: 'voiceControl',
    label: 'Φωνητικός έλεγχος παντού',
    hint: 'Πείτε στον βοηθό τι να πατήσει ή να γράψει, σε κάθε οθόνη.',
  },
  { id: 'highContrast', label: 'Υψηλή αντίθεση', hint: 'Πιο έντονα χρώματα και περιγράμματα.' },
  { id: 'screenReader', label: 'Αναγνώστης οθόνης', hint: 'Οι οδηγίες διαβάζονται φωναχτά.', emoji: '🔊' },
  { id: 'easyInteraction', label: 'Ευκολία χειρισμού', hint: 'Μεγαλύτερα κουμπιά και περισσότερος χώρος ανάμεσά τους.', emoji: '👆' },
  { id: 'easyRead', label: 'Απλοποιημένο κείμενο', hint: 'Πιο απλές λέξεις και μικρότερες προτάσεις στις οδηγίες.' },
  { id: 'simpleCard', label: 'Απλή κάρτα οδηγιών', hint: 'Μόνο τα βασικά της κάρτας. Ανενεργό: αναλυτική κάρτα.' },
  { id: 'vibrate', label: 'Δόνηση στη σάρωση', hint: 'Το κινητό δονείται όταν αναγνωριστεί το barcode.' },
]

/** "Μέγεθος γραμμάτων": one control, three options. */
export const TEXT_SIZE_ROW = {
  id: 'textSize',
  label: 'Μέγεθος γραμμάτων',
  hint: 'Όλο το κείμενο σε κανονικό, μεγάλο ή τεράστιο μέγεθος.',
} as const
export const TEXT_SIZES: readonly { id: TextSize; label: string }[] = [
  { id: 'normal', label: 'Κανονικό' },
  { id: 'large', label: 'Μεγάλο' },
  { id: 'gigantic', label: 'Τεράστιο' },
]

/** The rows of the settings screen, in this order. */
export const SETTINGS_ORDER = ['voice', 'voiceControl', 'textSize', 'highContrast', 'screenReader', 'easyInteraction', 'easyRead', 'simpleCard', 'vibrate'] as const

export const DELETE_ALL_LABEL = 'Διαγραφή όλων των δεδομένων'

/** What the screen shows for an unset switch: what the profile does today. */
function fromProfile(profile: Profile | null, blind: boolean) {
  const vision = profile?.needs.vision ?? 0
  const needs = profile?.needs ?? {}
  // Vision 2 suggests "Μεγάλο", vision 3 "Τεράστιο"; blind mode keeps the base size.
  const textSize: TextSize = blind ? 'normal' : vision >= 3 ? 'gigantic' : vision === 2 ? 'large' : 'normal'
  return {
    textSize,
    highContrast: !blind && vision === 3,
    easyInteraction: Boolean(needs.dexterity),
    simpleCard: Boolean(needs.comprehension || needs.attention || needs.memory),
  }
}

/** Whether each switch is on, as shown now. */
export function switchStates(settings: AppSettings, profile: Profile | null): Record<SwitchId, boolean> {
  const derived = fromProfile(profile, settings.assistantMode === 'blind')
  return {
    voice: settings.assistantMode !== 'off',
    voiceControl: voiceControlOn(settings),
    highContrast: settings.highContrast ?? derived.highContrast,
    screenReader: settings.screenReader ?? false,
    easyInteraction: settings.easyInteraction ?? derived.easyInteraction,
    easyRead: settings.readerView ? settings.readerView === 'easy-read' : settings.easyRead ?? false,
    simpleCard: settings.cardMode === 'auto' ? derived.simpleCard : settings.cardMode === 'simple',
    vibrate: settings.vibrate,
  }
}

/** The text size shown now: the user's choice, else the profile's suggestion. */
export function textSizeState(settings: AppSettings, profile: Profile | null): TextSize {
  return settings.textSize ?? fromProfile(profile, settings.assistantMode === 'blind').textSize
}

/** The settings change for choosing a text size. */
export function textSizePatch(size: TextSize): Partial<AppSettings> {
  return { textSize: size }
}

export function readerViewPatch(view?: ReaderViewId): Partial<AppSettings> {
  return { readerView: view, highContrast: view === undefined ? undefined : view === 'enhanced-visibility' }
}

export function assistantModePatch(mode: AppSettings['assistantMode'], previous: AppSettings['assistantMode']): Partial<AppSettings> {
  return mode !== 'off' && previous === 'off' ? { assistantMode: mode, readerView: 'audio' } : { assistantMode: mode }
}

/** The settings change for turning a switch on or off. Voice help never changes the first-launch sight answer (voiceMode). */
export function switchPatch(id: SwitchId, on: boolean, settings: AppSettings): Partial<AppSettings> {
  switch (id) {
    case 'voice':
      // On: the mode chosen at first launch; a user who said "no" then gets the floating button.
      return assistantModePatch(on ? (settings.voiceMode ?? 'low-vision') : 'off', settings.assistantMode)
    case 'voiceControl':
      return { voiceControl: on }
    case 'highContrast':
      return { highContrast: on }
    case 'screenReader':
      return { screenReader: on, readerView: undefined }
    case 'easyInteraction':
      return { easyInteraction: on }
    case 'easyRead':
      // Independent of "Υψηλή αντίθεση": each switch changes only its own setting.
      return { easyRead: on, readerView: undefined }
    case 'simpleCard':
      return { cardMode: on ? 'simple' : 'detailed' }
    case 'vibrate':
      return { vibrate: on }
  }
}

export interface RootAttributes {
  /** data-need-vision: the profile's vision need (its contrast at level 3), used only while size and contrast are unset. */
  needVision: 0 | 1 | 2 | 3
  /** data-text-size: the one attribute that sets the root text size. */
  textSize: TextSize
  /** data-high-contrast: stronger colours and borders. */
  highContrast: boolean
}

/**
 * How text size and contrast reach <html>. The text size is always the one
 * shown in Settings (chosen, or suggested by the profile). While neither the
 * size nor the contrast was ever set, the profile's vision need also applies
 * as before (none in blind mode).
 */
export function rootAttributes(settings: AppSettings, profile: Profile | null): RootAttributes {
  const blind = settings.assistantMode === 'blind'
  const vision = profile?.needs.vision ?? 0
  const textSize = textSizeState(settings, profile)
  if (settings.textSize === undefined && settings.highContrast === undefined) {
    return { needVision: blind ? 0 : vision, textSize, highContrast: false }
  }
  return { needVision: 0, textSize, highContrast: contrastValue(settings, profile, null) }
}

/**
 * The dexterity level for <html> (touch-target size): the "Ευκολία χειρισμού"
 * switch, once set, decides (on: at least 2; off: none); unset, the profile's.
 */
export function dexterityLevel(settings: AppSettings, profile: Profile | null): 0 | 1 | 2 | 3 {
  const fromProfile = profile?.needs.dexterity ?? 0
  if (settings.easyInteraction === undefined) return fromProfile
  return settings.easyInteraction ? (Math.max(2, fromProfile) as 2 | 3) : 0
}

/** "Φωνητικός έλεγχος παντού": the setting once set, else on for low-vision users (the bubble). */
export function voiceControlOn(settings: Pick<AppSettings, 'voiceControl' | 'assistantMode'>): boolean {
  return settings.voiceControl ?? settings.assistantMode === 'low-vision'
}

/** "Διαγραφή όλων": clears every store (after the user has confirmed). */
export function deleteAllData(stores: readonly { clear(): void }[]) {
  for (const store of stores) store.clear()
}

/**
 * Whether high contrast is on (data-high-contrast), for the screen on view.
 * An explicit contrast preference takes precedence. Otherwise, the profile
 * or the medicine screen's automatically chosen view may enable it.
 */
export function contrastValue(settings: AppSettings, profile: Profile | null, view: string | null): boolean {
  if (settings.highContrast !== undefined) return settings.highContrast
  return fromProfile(profile, settings.assistantMode === 'blind').highContrast || view === 'enhanced-visibility'
}
