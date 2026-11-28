import { useEffect } from 'react'
import { NEED_OPTIONS } from '../../data/placeholders'
import { createLocalStore } from '../../lib/localStore'
import type { Intensity, NeedId, Profile } from '../../types'
import { appliedNeeds } from './appliedNeeds.ts'

// The profile is set once, at first launch, and saved on the device. Every
// later launch loads it and applies it automatically. It changes only from
// the Profile tab.

const NEED_IDS = new Set<string>(NEED_OPTIONS.map((need) => need.id))

function isIntensity(value: unknown): value is Intensity {
  return value === 1 || value === 2 || value === 3
}

/** Keeps only known needs with valid intensities. */
function parse(data: unknown): Profile | null {
  if (typeof data !== 'object' || data === null) return null
  const needs = (data as { needs?: unknown }).needs
  if (typeof needs !== 'object' || needs === null) return null
  const clean: Profile['needs'] = {}
  for (const [id, level] of Object.entries(needs)) {
    if (NEED_IDS.has(id) && isIntensity(level)) clean[id as NeedId] = level
  }
  return { needs: clean }
}

export const profileStore = createLocalStore<Profile | null>('clearmed-icf.profile.v1', parse, null)

export const saveProfile = (profile: Profile) => profileStore.set(profile)

/** The saved profile, or null before first-launch setup. */
export const useProfile = () => profileStore.use()

/** "vision" → "needVision", shown on <html> as data-need-vision. */
const datasetKey = (id: NeedId) => `need${id[0].toUpperCase()}${id.slice(1)}`

/**
 * Applies the saved profile to the whole app: sets data-need-<need>="1|2|3"
 * on <html> for each need, and styles/tokens.css adapts to them (vision:
 * size of everything and contrast; dexterity: touch targets; comprehension:
 * line and word spacing; attention: no motion). Comprehension, attention and
 * memory also make the simple card the default (settingsStore).
 */
export function useApplyProfile(
  profile: Profile | null,
  {
    blind = false,
    vision,
    largeText = false,
    highContrast = false,
  }: {
    blind?: boolean
    /** The vision level to apply, when the settings decide it (settingsList.rootAttributes). */
    vision?: 0 | 1 | 2 | 3
    /** data-large-text and data-high-contrast, from the settings switches. */
    largeText?: boolean
    highContrast?: boolean
  } = {},
) {
  // Blind users: the vision need is recorded but does not scale the text (appliedNeeds).
  const needs = appliedNeeds(profile, { blind })
  if (vision !== undefined) {
    if (vision) needs.vision = vision
    else delete needs.vision
  }
  // A string key so the effect runs only when a level actually changes.
  const levels = NEED_OPTIONS.map((need) => needs[need.id] ?? 0).join('')
  useEffect(() => {
    const root = document.documentElement
    NEED_OPTIONS.forEach((need, i) => {
      const level = levels[i]
      if (level !== '0') root.dataset[datasetKey(need.id)] = level
      else delete root.dataset[datasetKey(need.id)]
    })
  }, [levels])
  useEffect(() => {
    const root = document.documentElement
    if (largeText) root.dataset.largeText = ''
    else delete root.dataset.largeText
    if (highContrast) root.dataset.highContrast = ''
    else delete root.dataset.highContrast
  }, [largeText, highContrast])
}

export function profilesEqual(a: Profile, b: Profile): boolean {
  return NEED_OPTIONS.every((need) => a.needs[need.id] === b.needs[need.id])
}
