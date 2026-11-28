// Understands one answer in the voice add flow (addFlow.ts). Dose and the
// free-text questions keep the user's own words, with no model at all.
// Times, meal, duration and yes/no answers go to the model (/api/field),
// which can only return a value of that question's shape; addFlow.ts checks
// it. If the relay cannot be reached, only answers that name the options'
// own words are understood. Pure module (fetch passed in) so node:test can run it.

import { normalizeForCheck } from './safety.ts'
import { SKIP, type FieldQuestion } from './addFlow.ts'

export const MAX_FIELD_TRANSCRIPT = 200
export const FIELD_TIMEOUT_MS = 9_000

/** "Skip" for an optional free-text question. */
const SKIP_WORDS = new Set(['τιποτα', 'τιποτε', 'παραλειψη', 'κανενα', 'καμια', 'οχι'])

type Fetch = (input: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>

/** Offline only: options named by their own label words (and ναι / όχι). */
export function offlineValue(question: FieldQuestion, transcript: string): unknown {
  const said = normalizeForCheck(transcript)
  const words = new Set(said.split(' '))
  const named = (label: string) => {
    const l = normalizeForCheck(label)
    return said === l || (l.split(' ').length === 1 && words.has(l))
  }
  if (question.kind === 'options') {
    if (question.options.some((o) => o.id === 'yes') && said === 'ναι') return 'yes'
    if (question.options.some((o) => o.id === 'no') && said === 'οχι') return 'no'
    return question.options.find((o) => named(o.label))?.id ?? null
  }
  if (question.kind === 'multi') {
    const ids = question.options.filter((o) => named(o.label)).map((o) => o.id)
    return ids.length ? ids : null
  }
  if (question.kind === 'duration') {
    const match = said.match(/(\d{1,3}) (ημερ|μερ|εβδομαδ|μην)/)
    if (!match) return null
    const unit = match[2] === 'εβδομαδ' ? 'weeks' : match[2] === 'μην' ? 'months' : 'days'
    return { count: match[1], unit }
  }
  return null
}

/** The value of the user's answer to `question`, or null if nothing usable was understood. */
export async function interpretField(
  question: FieldQuestion,
  transcript: string,
  {
    fetch: doFetch = globalThis.fetch as Fetch,
    timeoutMs = FIELD_TIMEOUT_MS,
    trace,
  }: { fetch?: Fetch; timeoutMs?: number; trace?: (event: string, detail?: unknown) => void } = {},
): Promise<unknown> {
  const tr = (event: string, detail?: unknown) => {
    try {
      trace?.(event, detail)
    } catch {
      // tracing must not change behaviour
    }
  }
  const said = transcript.replace(/\s+/g, ' ').trim()
  if (!said) return null

  // The user's own words, unchanged: no model for dose or free text.
  if (question.kind === 'text') return SKIP_WORDS.has(normalizeForCheck(said)) ? SKIP : said

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await doFetch('/api/field', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: question.prompt.slice(0, 200),
        kind: question.kind,
        options: question.options,
        transcript: said.slice(0, MAX_FIELD_TRANSCRIPT),
      }),
    })
    tr('add: field relay status', response.status)
    if (!response.ok) return offlineValue(question, said)
    const data = (await response.json()) as { value?: unknown }
    tr('add: field value', data?.value ?? null)
    return data?.value ?? null
  } catch (error) {
    tr('add: field relay failed', (error as Error)?.name ?? 'error')
    return offlineValue(question, said)
  } finally {
    clearTimeout(timer)
  }
}
