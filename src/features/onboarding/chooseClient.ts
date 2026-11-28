// Understands a spoken answer on a first-launch screen through the model
// (/api/choose). The browser accepts only an id from the screen's own
// options; when the relay cannot be reached, only the exact words "ναι",
// "όχι" and "συνέχεια" still work. Pure module (fetch passed in) so
// node:test can run it.

import { normalizeForCheck } from '../agent/safety.ts'

export interface ChoiceOption {
  id: string
  label: string
}

export type ChoiceResult =
  | { kind: 'chosen'; id: string; via: 'model' | 'fallback' }
  /** The model answered, but with no option from the list (null, unknown id, bad JSON). */
  | { kind: 'no-match' }
  /** The relay could not be reached, and the words were not an exact fallback word either. */
  | { kind: 'unavailable' }

export const MAX_TRANSCRIPT_CHARS = 200
export const CHOOSE_CLIENT_TIMEOUT_MS = 9_000

/** Offline fallback only: an answer that is exactly one of these words. */
const FALLBACK_WORDS: Record<string, string> = { ναι: 'yes', οχι: 'no', συνεχεια: 'continue' }

export function fallbackChoice(transcript: string, options: readonly ChoiceOption[]): string | null {
  const id = FALLBACK_WORDS[normalizeForCheck(transcript)]
  return id && options.some((o) => o.id === id) ? id : null
}

type Fetch = (input: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>

export async function chooseOption(
  { question, options, transcript }: { question: string; options: readonly ChoiceOption[]; transcript: string },
  { fetch: doFetch = globalThis.fetch as Fetch, timeoutMs = CHOOSE_CLIENT_TIMEOUT_MS }: { fetch?: Fetch; timeoutMs?: number } = {},
): Promise<ChoiceResult> {
  const said = transcript.trim().slice(0, MAX_TRANSCRIPT_CHARS)
  if (!said) return { kind: 'no-match' }

  const offline = (): ChoiceResult => {
    const id = fallbackChoice(said, options)
    return id ? { kind: 'chosen', id, via: 'fallback' } : { kind: 'unavailable' }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await doFetch('/api/choose', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      // Only these three things: no profile, no settings.
      body: JSON.stringify({ question, options: options.map(({ id, label }) => ({ id, label })), transcript: said }),
    })
    if (!response.ok) return offline()
    const data = (await response.json()) as { option?: unknown }
    const id = data?.option
    return typeof id === 'string' && options.some((o) => o.id === id)
      ? { kind: 'chosen', id, via: 'model' }
      : { kind: 'no-match' }
  } catch {
    return offline() // network error, timeout, or a body that is not JSON
  } finally {
    clearTimeout(timer)
  }
}
