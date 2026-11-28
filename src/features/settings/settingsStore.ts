import { createLocalStore } from '../../lib/localStore'
import type { Profile } from '../../types'
import type { CardMode } from '../guidance/cardContent'
import { isReaderViewId, type ReaderViewId } from '../guidance/readerView'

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
  /** "Μεγάλα γράμματα". Unset: the profile's vision need decides, as before. */
  largeText?: boolean
  /** "Υψηλή αντίθεση" (and the enhanced-visibility view). Unset: the profile decides. */
  highContrast?: boolean
  /** "Εύκολη ανάγνωση": the easy-read view. */
  easyRead?: boolean
  /** Explicitly selected leaflet view. Unset: the settings and profile decide. */
  readerView?: ReaderViewId
}

const DEFAULTS: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }

const optionalBoolean = (value: unknown) => (typeof value === 'boolean' ? value : undefined)

const MODES: readonly AssistantMode[] = ['off', 'blind', 'low-vision']

/** Strict: unknown or wrongly typed fields fall back to their defaults. */
function parse(data: unknown): AppSettings | null {
  if (typeof data !== 'object' || data === null) return null
  const { cardMode, vibrate, assistantMode, describeScreen, blindMode, voiceMode, largeText, highContrast, easyRead, readerView } =
    data as Partial<Record<keyof AppSettings | 'blindMode', unknown>>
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
  if (optionalBoolean(largeText) !== undefined) settings.largeText = largeText as boolean
  if (optionalBoolean(highContrast) !== undefined) settings.highContrast = highContrast as boolean
  if (optionalBoolean(easyRead) !== undefined) settings.easyRead = easyRead as boolean
  if (isReaderViewId(readerView)) settings.readerView = readerView
  return settings
}

export const settingsStore = createLocalStore<AppSettings>('clearmed-icf.settings.v1', parse, DEFAULTS)

export const useSettings = () => settingsStore.use()

export function updateSettings(patch: Partial<AppSettings>) {
  settingsStore.set({ ...settingsStore.get(), ...patch })
}

/** The card view to open with: the setting, or "auto" decided by the profile. */
export function defaultCardMode(settings: AppSettings, profile: Profile | null): CardMode {
  if (settings.cardMode !== 'auto') return settings.cardMode
  const needs = profile?.needs ?? {}
  return needs.comprehension || needs.attention || needs.memory ? 'simple' : 'detailed'
}
