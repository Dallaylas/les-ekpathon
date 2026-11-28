import { createLocalStore } from '../../lib/localStore'
import type { Profile } from '../../types'
import type { CardMode } from '../guidance/cardContent'

import { DEFAULTS, parseSettings, type AppSettings } from './settingsParse.ts'

export type { AppSettings, AssistantMode, TextSize } from './settingsParse.ts'
export { parseSettings } from './settingsParse.ts'

export const settingsStore = createLocalStore<AppSettings>('clearmed-icf.settings.v1', parseSettings, DEFAULTS)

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
