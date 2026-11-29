// The app settings' shape, and reading saved data (with migrations from
// older versions). Pure module (type-only imports) so node:test can run it.

import type { CardMode } from '../guidance/cardContent'
import { isReaderViewId, type ReaderViewId } from '../guidance/readerView.ts'

/** "Μέγεθος γραμμάτων": Κανονικό, Μεγάλο, Τεράστιο. */
export type TextSize = 'normal' | 'large' | 'gigantic'
const TEXT_SIZES: readonly TextSize[] = ['normal', 'large', 'gigantic']

/** Voice help: off; blind (the app opens on the full-page assistant); low-vision (a floating assistant bubble). */
export type AssistantMode = 'off' | 'blind' | 'low-vision'

/** App settings, in the Profile tab (voice help is also chosen at first launch). Saved on the device only. */
export interface AppSettings {
  /** Card view when it opens: from the profile, or always one of the two. */
  cardMode: 'auto' | CardMode
  /** Vibrate when a barcode is recognised. */
  vibrate: boolean
  /** Voice help. Never sent to /api/agent. */
  assistantMode: AssistantMode
  /** Blind users: the assistant describes the screen's buttons and contents (chosen at first launch). */
  describeScreen: boolean
  /**
   * The voice-help mode from the first-launch sight answer, kept when voice
   * help is switched off, so switching it on again restores it.
   */
  voiceMode?: Exclude<AssistantMode, 'off'>
  /** "Μέγεθος γραμμάτων". Unset: the profile's vision need decides. */
  textSize?: TextSize
  /** Global contrast from the selected reader view. Also reads preferences saved by the former switch. */
  highContrast?: boolean
  /** "Απλοποιημένο κείμενο": the easy-read view. */
  easyRead?: boolean
  /** "Αναγνώστης οθόνης": the instructions open in the read-aloud view. Unset: off. */
  screenReader?: boolean
  /** "Ευκολία χειρισμού": bigger touch targets and more room between them. Unset: the profile decides. */
  easyInteraction?: boolean
  /** "Φωνητικός έλεγχος παντού": the bubble acts on any screen from a spoken sentence. Unset: on for low-vision users. */
  voiceControl?: boolean
  /** Explicitly selected leaflet view (Settings). Unset: the settings and profile decide. */
  readerView?: ReaderViewId
  /** The welcome after onboarding ("Κατάλαβα, καλωσήρθατε στο Medor.") has played. Unset: false. Cleared with all data. */
  introPlayed?: boolean
}

export const DEFAULTS: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }

const optionalBoolean = (value: unknown) => (typeof value === 'boolean' ? value : undefined)

const MODES: readonly AssistantMode[] = ['off', 'blind', 'low-vision']

/** Strict: unknown or wrongly typed fields fall back to their defaults. */
export function parseSettings(data: unknown): AppSettings | null {
  if (typeof data !== 'object' || data === null) return null
  const { cardMode, vibrate, assistantMode, describeScreen, blindMode, voiceMode, textSize, largeText, highContrast, easyRead, readerView, screenReader, easyInteraction, voiceControl, introPlayed } =
    data as Partial<Record<keyof AppSettings | 'blindMode' | 'largeText', unknown>>
  const settings: AppSettings = {
    cardMode: cardMode === 'simple' || cardMode === 'detailed' ? cardMode : 'auto',
    vibrate: typeof vibrate === 'boolean' ? vibrate : DEFAULTS.vibrate,
    assistantMode: MODES.includes(assistantMode as AssistantMode)
      ? (assistantMode as AssistantMode)
      : blindMode === true // saved by older versions
        ? 'blind'
        : DEFAULTS.assistantMode,
    describeScreen: typeof describeScreen === 'boolean' ? describeScreen : DEFAULTS.describeScreen,
  }
  // Saved before voiceMode existed: the current mode is the first-launch choice.
  const mode = voiceMode === 'blind' || voiceMode === 'low-vision' ? voiceMode : settings.assistantMode
  if (mode !== 'off') settings.voiceMode = mode
  if (TEXT_SIZES.includes(textSize as TextSize)) settings.textSize = textSize as TextSize
  // Saved before the three sizes: the old "Μεγάλα γράμματα" switch.
  else if (largeText === true) settings.textSize = 'large'
  else if (largeText === false) settings.textSize = 'normal'
  if (optionalBoolean(highContrast) !== undefined) settings.highContrast = highContrast as boolean
  if (optionalBoolean(easyRead) !== undefined) settings.easyRead = easyRead as boolean
  if (isReaderViewId(readerView)) settings.readerView = readerView
  if (optionalBoolean(screenReader) !== undefined) settings.screenReader = screenReader as boolean
  if (optionalBoolean(easyInteraction) !== undefined) settings.easyInteraction = easyInteraction as boolean
  if (optionalBoolean(voiceControl) !== undefined) settings.voiceControl = voiceControl as boolean
  // Saved before the welcome existed: not played (false).
  if (introPlayed === true) settings.introPlayed = true
  return settings
}

