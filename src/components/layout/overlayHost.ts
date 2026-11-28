import { useSyncExternalStore } from 'react'

// The current screen's overlay layer: the area between its top and bottom
// bars, where floating UI (the low-vision assistant bubble) is drawn with a
// portal. The bubble itself lives above the screens, so its state survives
// navigation; only where it is drawn changes.

let host: HTMLElement | null = null
const listeners = new Set<() => void>()

/** Callback ref for the current screen's overlay layer. */
export function registerOverlayHost(element: HTMLElement | null) {
  if (!element) return
  host = element
  listeners.forEach((listener) => listener())
  return () => {
    if (host !== element) return
    host = null
    listeners.forEach((listener) => listener())
  }
}

export function useOverlayHost(): HTMLElement | null {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => host,
    () => null,
  )
}
