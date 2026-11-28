import { createLocalStore } from '../../lib/localStore'
import type { Profile } from '../../types'
import type { CardMode } from '../guidance/cardContent'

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
}

const DEFAULTS: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }

const MODES: readonly AssistantMode[] = ['off', 'blind', 'low-vision']

/** Strict: unknown or wrongly typed fields fall back to their defaults. */
function parse(data: unknown): AppSettings | null {
  if (typeof data !== 'object' || data === null) return null
  const { cardMode, vibrate, assistantMode, describeScreen, blindMode } = data as Partial<Record<keyof AppSettings | 'blindMode', unknown>>
  return {
    cardMode: cardMode === 'simple' || cardMode === 'detailed' ? cardMode : 'auto',
    vibrate: typeof vibrate === 'boolean' ? vibrate : DEFAULTS.vibrate,
    assistantMode: MODES.includes(assistantMode as AssistantMode)
      ? (assistantMode as AssistantMode)
      : blindMode === true // saved by older versions
        ? 'blind'
        : DEFAULTS.assistantMode,
    describeScreen: typeof describeScreen === 'boolean' ? describeScreen : DEFAULTS.describeScreen,
  }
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
