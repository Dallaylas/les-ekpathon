// The settings screen as data: six on/off switches in a fixed order, what
// each one shows (from the settings and the profile) and what it writes,
// and how large text and high contrast reach the page. The profile's needs
// are not edited here. Pure module (type-only imports) so node:test can run it.

import type { AppSettings } from './settingsStore'
import type { Profile } from '../../types'

export type SwitchId = 'voice' | 'largeText' | 'highContrast' | 'easyRead' | 'simpleCard' | 'vibrate'

export interface SwitchDef {
  id: SwitchId
  label: string
  hint: string
}

/** In this order on the screen. */
export const SWITCHES: readonly SwitchDef[] = [
  { id: 'voice', label: 'Φωνητική βοήθεια', hint: 'Η εφαρμογή σας ακούει και σας μιλά.' },
  { id: 'largeText', label: 'Μεγάλα γράμματα', hint: 'Όλο το κείμενο στο μεγαλύτερο μέγεθος.' },
  { id: 'highContrast', label: 'Υψηλή αντίθεση', hint: 'Πιο έντονα χρώματα και περιγράμματα.' },
  { id: 'easyRead', label: 'Εύκολη ανάγνωση', hint: 'Πιο απλές λέξεις και μικρότερες προτάσεις στις οδηγίες.' },
  { id: 'simpleCard', label: 'Απλή κάρτα οδηγιών', hint: 'Μόνο τα βασικά της κάρτας. Ανενεργό: αναλυτική κάρτα.' },
  { id: 'vibrate', label: 'Δόνηση στη σάρωση', hint: 'Το κινητό δονείται όταν αναγνωριστεί το barcode.' },
]

export const DELETE_ALL_LABEL = 'Διαγραφή όλων των δεδομένων'

/** What the screen shows for an unset switch: what the profile does today. */
function fromProfile(profile: Profile | null, blind: boolean) {
  const vision = profile?.needs.vision ?? 0
  const needs = profile?.needs ?? {}
  return {
    largeText: !blind && vision >= 2,
    highContrast: !blind && vision === 3,
    simpleCard: Boolean(needs.comprehension || needs.attention || needs.memory),
  }
}

/** Whether each switch is on, as shown now. */
export function switchStates(settings: AppSettings, profile: Profile | null): Record<SwitchId, boolean> {
  const derived = fromProfile(profile, settings.assistantMode === 'blind')
  return {
    voice: settings.assistantMode !== 'off',
    largeText: settings.largeText ?? derived.largeText,
    highContrast: settings.highContrast ?? derived.highContrast,
    easyRead: settings.easyRead ?? false,
    simpleCard: settings.cardMode === 'auto' ? derived.simpleCard : settings.cardMode === 'simple',
    vibrate: settings.vibrate,
  }
}

/** The settings change for turning a switch on or off. Voice help never changes the first-launch sight answer (voiceMode). */
export function switchPatch(id: SwitchId, on: boolean, settings: AppSettings): Partial<AppSettings> {
  switch (id) {
    case 'voice':
      // On: the mode chosen at first launch; a user who said "no" then gets the floating button.
      return { assistantMode: on ? (settings.voiceMode ?? 'low-vision') : 'off' }
    case 'largeText':
      return { largeText: on }
    case 'highContrast':
      return { highContrast: on }
    case 'easyRead':
      return { easyRead: on }
    case 'simpleCard':
      return { cardMode: on ? 'simple' : 'detailed' }
    case 'vibrate':
      return { vibrate: on }
  }
}

export interface RootAttributes {
  /** data-need-vision: the profile's text scale, used only while both switches are unset. */
  needVision: 0 | 1 | 2 | 3
  /** data-large-text: the largest text size. */
  largeText: boolean
  /** data-high-contrast: stronger colours and borders. */
  highContrast: boolean
}

/**
 * How text size and contrast reach <html>. While neither switch was ever
 * touched, the profile's vision need applies exactly as before (none in
 * blind mode). Once one is set, the two switches decide; an unset one shows
 * and keeps what the profile gave.
 */
export function rootAttributes(settings: AppSettings, profile: Profile | null): RootAttributes {
  const blind = settings.assistantMode === 'blind'
  const vision = profile?.needs.vision ?? 0
  if (settings.largeText === undefined && settings.highContrast === undefined) {
    return { needVision: blind ? 0 : vision, largeText: false, highContrast: false }
  }
  const states = switchStates(settings, profile)
  return { needVision: 0, largeText: states.largeText, highContrast: states.highContrast }
}

/** "Διαγραφή όλων": clears every store (after the user has confirmed). */
export function deleteAllData(stores: readonly { clear(): void }[]) {
  for (const store of stores) store.clear()
}

/**
 * Whether high contrast is on (data-high-contrast), for the screen on view.
 * - The "Υψηλή αντίθεση" switch, once set, decides: on is on, off is off.
 * - Unset: what the switch shows from the profile (vision 3).
 * - The instructions' "Υψηλή αντίθεση" view (`view`, the medicine screen's
 *   own choice) may turn contrast on, but never while the switch is
 *   explicitly off: the switch must always do what it shows.
 */
export function contrastValue(settings: AppSettings, profile: Profile | null, view: string | null): boolean {
  if (settings.highContrast !== undefined) return settings.highContrast
  return switchStates(settings, profile).highContrast || view === 'enhanced-visibility'
}
