import { useSyncExternalStore } from 'react'
import type { RouteId } from '../types'

// Hash routing (#home, #scan, #settings) with no router dependency.
// Swiping between the two home pages replaces the history entry, so the back
// button does not step through swipes; opening settings pushes one.

const ROUTES: readonly RouteId[] = ['scan', 'home', 'settings']
export const DEFAULT_ROUTE: RouteId = 'home'

function isRouteId(value: string): value is RouteId {
  return (ROUTES as readonly string[]).includes(value)
}

function readRoute(): RouteId {
  const hash = window.location.hash.slice(1)
  return isRouteId(hash) ? hash : DEFAULT_ROUTE
}

const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
  }
}

export function navigate(route: RouteId, { replace = false } = {}) {
  if (route === readRoute() && window.location.hash) return
  const url = `#${route}`
  if (replace) window.history.replaceState(window.history.state, '', url)
  else window.history.pushState({ inApp: true }, '', url)
  listeners.forEach((listener) => listener())
}

/** Leave a pushed screen: go back if the app pushed it, else replace with home. */
export function navigateBack() {
  if ((window.history.state as { inApp?: boolean } | null)?.inApp) window.history.back()
  else navigate(DEFAULT_ROUTE, { replace: true })
}

export function useRoute(): RouteId {
  return useSyncExternalStore(subscribe, readRoute, () => DEFAULT_ROUTE)
}
