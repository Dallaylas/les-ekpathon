import { useSyncExternalStore } from 'react'

/**
 * A value saved on the device (localStorage, as JSON) that React components
 * can subscribe to. If storage is blocked (private mode, policy) the value
 * lives in memory for the session instead.
 */
export interface LocalStore<T> {
  get(): T
  set(value: T): void
  /** Removes the saved value; get() returns the initial value again. */
  clear(): void
  /** React hook: the current value, re-rendering on changes (also from other tabs). */
  use(): T
}

/**
 * @param parse  Validates stored JSON; return null to treat it as missing.
 * @param initial  Value when nothing (valid) is stored.
 */
export function createLocalStore<T>(
  key: string,
  parse: (data: unknown) => T | null,
  initial: T,
): LocalStore<T> {
  let memoryRaw: string | null = null
  // Cache by raw string so useSyncExternalStore gets a stable snapshot.
  let cachedRaw: string | null | undefined
  let cached: T = initial
  const listeners = new Set<() => void>()

  function read(): string | null {
    try {
      return window.localStorage.getItem(key) ?? memoryRaw
    } catch {
      return memoryRaw
    }
  }

  function get(): T {
    const raw = read()
    if (raw !== cachedRaw) {
      cachedRaw = raw
      let value: T | null = null
      if (raw) {
        try {
          value = parse(JSON.parse(raw))
        } catch {
          value = null
        }
      }
      cached = value ?? initial
    }
    return cached
  }

  function notify() {
    listeners.forEach((listener) => listener())
  }

  function set(value: T) {
    const raw = JSON.stringify(value)
    memoryRaw = raw
    try {
      window.localStorage.setItem(key, raw)
    } catch {
      // storage unavailable: memoryRaw keeps it for this session
    }
    notify()
  }

  function clear() {
    memoryRaw = null
    try {
      window.localStorage.removeItem(key)
    } catch {
      // nothing stored
    }
    notify()
  }

  function subscribe(onChange: () => void) {
    listeners.add(onChange)
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) onChange()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(onChange)
      window.removeEventListener('storage', onStorage)
    }
  }

  return {
    get,
    set,
    clear,
    use: () => useSyncExternalStore(subscribe, get, () => initial),
  }
}
