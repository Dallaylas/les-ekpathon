import { useEffect, useSyncExternalStore } from 'react'
import { NEED_OPTIONS } from '../../data/placeholders'
import type { Intensity, NeedId, Profile } from '../../types'

// The profile is set once, at first launch, and saved on the device
// (localStorage). Every later launch loads it and applies it automatically.
// It changes only from Settings.

const STORAGE_KEY = 'clearmed-icf.profile.v1'
const NEED_IDS = new Set<string>(NEED_OPTIONS.map((need) => need.id))

function isIntensity(value: unknown): value is Intensity {
  return value === 1 || value === 2 || value === 3
}

/** Parses stored JSON, keeping only known needs with valid intensities. */
function parse(raw: string | null): Profile | null {
  if (!raw) return null
  try {
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const needs = (data as { needs?: unknown }).needs
    if (typeof needs !== 'object' || needs === null) return null
    const clean: Profile['needs'] = {}
    for (const [id, level] of Object.entries(needs)) {
      if (NEED_IDS.has(id) && isIntensity(level)) clean[id as NeedId] = level
    }
    return { needs: clean }
  } catch {
    return null
  }
}

// Cache by raw string so useSyncExternalStore gets a stable snapshot.
let cachedRaw: string | null | undefined
let cachedProfile: Profile | null = null

// Fallback when storage is blocked (private mode, policy): this session only.
let memoryRaw: string | null = null

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? memoryRaw
  } catch {
    return memoryRaw
  }
}

function getSnapshot(): Profile | null {
  const raw = readStorage()
  if (raw !== cachedRaw) {
    cachedRaw = raw
    cachedProfile = parse(raw)
  }
  return cachedProfile
}

const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // Another tab saving the profile.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

export function saveProfile(profile: Profile) {
  const raw = JSON.stringify(profile)
  memoryRaw = raw
  try {
    window.localStorage.setItem(STORAGE_KEY, raw)
  } catch {
    // Storage unavailable: memoryRaw keeps it for this session.
  }
  listeners.forEach((listener) => listener())
}

/** The saved profile, or null before first-launch setup. */
export function useProfile(): Profile | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}

/**
 * Applies the saved profile to the whole app. Vision sets the text scale
 * (every size is in rem). Other needs are for the card logic, not built yet.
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
