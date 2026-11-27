import { useEffect } from 'react'
import { NEED_OPTIONS } from '../../data/placeholders'
import { createLocalStore } from '../../lib/localStore'
import type { Intensity, NeedId, Profile } from '../../types'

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

/**
 * Applies the saved profile to the whole app. Vision sets the text scale
 * (every size is in rem). Comprehension, attention and memory pick the
 * card's default view (see useCardMode).
 */
export function useApplyProfile(profile: Profile | null) {
  const vision = profile?.needs.vision
  useEffect(() => {
    const root = document.documentElement
    if (vision) root.dataset.textScale = String(vision)
    else delete root.dataset.textScale
  }, [vision])
}

export function profilesEqual(a: Profile, b: Profile): boolean {
  return NEED_OPTIONS.every((need) => a.needs[need.id] === b.needs[need.id])
}
