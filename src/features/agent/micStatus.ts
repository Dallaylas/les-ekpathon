import { useSyncExternalStore } from 'react'

// Whether an assistant microphone is really listening right now (the
// low-vision bubble publishes its state here), so other screens can show
// an honest "Ακούω" indicator.

let listening = false
const listeners = new Set<() => void>()

export function setMicListening(value: boolean) {
  if (listening === value) return
  listening = value
  listeners.forEach((listener) => listener())
}

export function useMicListening(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => listening,
    () => false,
  )
}
