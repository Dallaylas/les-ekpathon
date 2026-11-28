// The bubble's scanner as its own full page (#scan). The assistant bubble
// asks for a scan (add_medicine); instead of a small camera in its panel, the
// app navigates to the scan page, and the page hands the outcome back here
// when it closes. Leaving the page any other way (Back) counts as cancelled.
// Pure module so node:test can run it.

import type { ScanOutcome } from '../agent/tools'

export interface ScanRequests<O> {
  /** Stores who waits for the outcome, then opens the page. */
  open(resolve: (outcome: O) => void, navigate: (path: string) => void): void
  /** Whether a scan is waiting (the page shows only then). */
  pending(): boolean
  /** Hands the outcome to whoever asked, once. Returns false when nobody was waiting. */
  finish(outcome: O): boolean
}

/** The route of the full scan page. */
export const SCAN_ROUTE = 'scan'

export function createScanRequests<O>(): ScanRequests<O> {
  let waiting: ((outcome: O) => void) | null = null
  return {
    open(resolve, navigate) {
      waiting = resolve
      navigate(SCAN_ROUTE)
    },
    pending: () => waiting !== null,
    finish(outcome) {
      const resolve = waiting
      waiting = null
      resolve?.(outcome)
      return resolve !== null
    },
  }
}

/** The one scan request at a time from the assistant bubble. */
export const bubbleScan = createScanRequests<ScanOutcome>()
