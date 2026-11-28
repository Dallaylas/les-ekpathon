import { createLocalStore } from '../../lib/localStore'
import type { Profile } from '../../types'
import type { CardMode } from '../guidance/cardContent'

/** App settings, in the Profile tab (blind mode is also chosen at first launch). */
export interface AppSettings {
  /** Card view when it opens: from the profile, or always one of the two. */
  cardMode: 'auto' | CardMode
  /** Vibrate when a barcode is recognised. */
  vibrate: boolean
  /** Open the voice assistant (#agent) when the app starts. */
  blindMode: boolean
}

const DEFAULTS: AppSettings = { cardMode: 'auto', vibrate: true, blindMode: false }

/** Strict: unknown or wrongly typed fields fall back to their defaults. */
function parse(data: unknown): AppSettings | null {
  if (typeof data !== 'object' || data === null) return null
  const { cardMode, vibrate, blindMode } = data as Partial<Record<keyof AppSettings, unknown>>
  return {
    cardMode: cardMode === 'simple' || cardMode === 'detailed' ? cardMode : 'auto',
    vibrate: typeof vibrate === 'boolean' ? vibrate : DEFAULTS.vibrate,
    blindMode: typeof blindMode === 'boolean' ? blindMode : DEFAULTS.blindMode,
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
