import { useMemo, useSyncExternalStore } from 'react'
import type { RouteId } from '../types'

// Hash routing with no router dependency:
//   #medicines        my medicines (default, home)
//   #profile          profile and settings (pushed, from the top-right button)
//   #add              add a medicine (pushed)
//   #medicine/<id>    one saved medicine's card (pushed)
//   #leaflet-demo/<barcode>  start the add flow with a demo package selected
//   #agent            voice assistant (blind mode opens it on launch)
//   #scan             full scan page, opened by the assistant bubble (scan/BubbleScanScreen.tsx)

export interface Route {
  id: RouteId
  /** The part after "/", e.g. a saved medicine's id. */
  param: string | null
}

const ROUTES: readonly RouteId[] = ['medicines', 'profile', 'add', 'medicine', 'leaflet-demo', 'agent', 'scan']
export const DEFAULT_ROUTE: RouteId = 'medicines'

function parse(hash: string): Route {
  const [id, ...rest] = hash.replace(/^#/, '').split('/')
  const param = rest.length ? decodeURIComponent(rest.join('/')) : null
  if (!(ROUTES as readonly string[]).includes(id)) return { id: DEFAULT_ROUTE, param: null }
  if ((id === 'medicine' || id === 'leaflet-demo') && !param) return { id: DEFAULT_ROUTE, param: null }
  return { id: id as RouteId, param }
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

/** Path without "#", e.g. "add" or `medicine/${id}`. */
export function navigate(path: string, { replace = false } = {}) {
  const url = `#${path}`
  if (url === window.location.hash) return
  if (replace) window.history.replaceState(window.history.state, '', url)
  else window.history.pushState({ inApp: true }, '', url)
  listeners.forEach((listener) => listener())
}

/** Leave a pushed screen: go back if the app pushed it, else replace with the default. */
export function navigateBack() {
  if ((window.history.state as { inApp?: boolean } | null)?.inApp) window.history.back()
  else navigate(DEFAULT_ROUTE, { replace: true })
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  return useMemo(() => parse(hash), [hash])
}
