// Understands what the user says on a first-launch screen through the model
// (/api/choose): an answer picks one of the screen's options; a question
// gets a short reply about the screen. The browser accepts only an id from
// the screen's own options; when the relay cannot be reached, only the exact
// words "ναι", "όχι" and "συνέχεια" still work. Medicine and emergency
// questions are answered locally, before any model call (safety.ts). Pure
// module (fetch passed in) so node:test can run it.

import { EMERGENCY_REPLY, normalizeForCheck, precheck } from '../agent/safety.ts'

export interface ChoiceOption {
  id: string
  label: string
}

export type ChoiceResult =
  | { kind: 'chosen'; id: string; via: 'model' | 'fallback' }
  /** The user asked something: a short reply to speak, then the question again. */
  | { kind: 'answer'; text: string; via: 'model' | 'local' }
  /** The model answered, but with no option from the list (null, unknown id, bad JSON). */
  | { kind: 'no-match' }
  /** The relay could not be reached, and the words were not an exact fallback word either. */
  | { kind: 'unavailable' }

export const MAX_TRANSCRIPT_CHARS = 200
export const MAX_CONTEXT_CHARS = 300
export const MAX_ANSWER_CHARS = 300

/** A medicine or dose question during setup: never answered by the model. */
export const AFTER_SETUP = 'Για τα φάρμακα μπορείτε να ρωτήσετε μόλις τελειώσει η ρύθμιση.'
export const CHOOSE_CLIENT_TIMEOUT_MS = 9_000

/** Offline fallback only: an answer that is exactly one of these words. */
/**
 * Offline fallback only: the screens' own words, accent- and case-insensitive.
 * Checked in this order; an id counts only if the screen offers it. Old and
 * new labels both work ("καθόλου" and "δεν βλέπω καθόλου", "όχι" and "όχι,
 * θα είμαι μόνο ο βοηθός σας").
 */
const FALLBACK_RULES: readonly [RegExp, string][] = [
  [/(^| )μονο ο βοηθοσ( |$)/, 'no'],
  [/(^| )οχι( |$)/, 'no'],
  [/(^| )καθολου( |$)/, 'none'],
  [/(^| )λιγο( |$)/, 'little'],
  [/(^| )κανονικα( |$)/, 'normal'],
  [/(^| )(ναι|θελω)( |$)/, 'yes'],
  [/(^| )συνεχεια( |$)/, 'continue'],
]

/** Words that accept the offline fallback: shown in the trace and the docs. */
export const FALLBACK_PHRASES = ['ναι', 'θέλω', 'όχι', 'μόνο ο βοηθός', 'καθόλου', 'λίγο', 'κανονικά', 'συνέχεια'] as const

export function fallbackChoice(transcript: string, options: readonly ChoiceOption[]): string | null {
  const said = normalizeForCheck(transcript)
  if (!said) return null
  for (const [pattern, id] of FALLBACK_RULES) {
    if (pattern.test(said) && options.some((o) => o.id === id)) return id
  }
  return null
}

type Fetch = (input: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>

export async function chooseOption(
  {
    question,
    options,
    transcript,
    context,
  }: {
    question: string
    options: readonly ChoiceOption[]
    transcript: string
    /** A short description of the screen and its options (at most 300 characters). */
    context?: string
  },
  {
    fetch: doFetch = globalThis.fetch as Fetch,
    timeoutMs = CHOOSE_CLIENT_TIMEOUT_MS,
    trace,
  }: {
    fetch?: Fetch
    timeoutMs?: number
    /** Debug trace (see debugTrace.ts); never allowed to throw. */
    trace?: (event: string, detail?: unknown) => void
  } = {},
): Promise<ChoiceResult> {
  const tr = (event: string, detail?: unknown) => {
    try {
      trace?.(event, detail)
    } catch {
      // tracing must not change behaviour
    }
  }
  const said = transcript.trim().slice(0, MAX_TRANSCRIPT_CHARS)
  if (!said) return { kind: 'no-match' }

  // Emergencies and medicine questions get the app's fixed replies, with no model call.
  const safety = precheck(said)
  if (safety) {
    const text = safety.kind === 'emergency' ? EMERGENCY_REPLY : AFTER_SETUP
    tr('answer: local safety reply', safety.kind)
    return { kind: 'answer', text, via: 'local' }
  }
  tr('answer: sent to /api/choose', said)

  const offline = (): ChoiceResult => {
    const id = fallbackChoice(said, options)
    tr('answer: offline fallback', id ?? 'no exact word')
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
      body: JSON.stringify({
        question,
        options: options.map(({ id, label }) => ({ id, label })),
        transcript: said,
        ...(context ? { context: context.slice(0, MAX_CONTEXT_CHARS) } : {}),
      }),
    })
    tr('answer: relay status', response.status)
    if (!response.ok) return offline()
    const data = (await response.json()) as { option?: unknown; answer?: unknown }
    const id = data?.option
    tr('answer: parsed option', id === undefined ? 'missing' : id)
    if (typeof id === 'string' && options.some((o) => o.id === id)) return { kind: 'chosen', id, via: 'model' }
    const answer = typeof data?.answer === 'string' ? data.answer.replace(/\s+/g, ' ').trim().slice(0, MAX_ANSWER_CHARS) : ''
    if (answer) tr('answer: reply', answer)
    return answer ? { kind: 'answer', text: answer, via: 'model' } : { kind: 'no-match' }
  } catch (error) {
    tr('answer: relay failed', (error as Error)?.name ?? 'error')
    return offline() // network error, timeout, or a body that is not JSON
  } finally {
    clearTimeout(timer)
  }
}
