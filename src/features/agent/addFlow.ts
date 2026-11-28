// Adding a medicine by voice, run by the browser from the moment the
// medicine is chosen: it asks for each missing detail of the medicine form
// (times, dose, meal, duration, then MEDICINE_QUESTIONS in the form's order),
// reads everything back, and saves only on a clear yes. The model only helps
// understand an answer (fieldClient.ts); every value is checked here, and
// dose and free-text answers are kept exactly as the user said them.
// Pure module (explicit .ts imports) so node:test can run it.

import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS, type MedicineQuestion } from '../../data/placeholders.ts'
import type { Regimen } from '../medication/regimen'
import { MAX_DOSE_CHARS, describeRegimen } from './schedule.ts'

export type FieldId = 'duplicate' | 'slots' | 'dose' | 'meal' | 'duration' | `q:${string}` | 'confirm'
/** How an answer is understood: one option, several options, a duration, or the user's own words. */
export type FieldKind = 'options' | 'multi' | 'duration' | 'text'

export interface FieldOption {
  id: string
  label: string
}

export interface FieldQuestion {
  field: FieldId
  /** Spoken and shown. */
  text: string
  /** The short question sent with the answer to the model (at most 200 characters). */
  prompt: string
  kind: FieldKind
  options: FieldOption[]
  maxChars?: number
}

/** An answer the user chose to skip ("τίποτα"): stored as no answer. */
export const SKIP = { skip: true } as const

export const MAX_TEXT_CHARS = 200
export const NOTHING_SAVED = 'Δεν αποθηκεύτηκε τίποτα.'
export const SAVE_QUESTION = 'Να το αποθηκεύσω;'
const NOT_UNDERSTOOD = 'Δεν το κατάλαβα.'

export const QUESTION_TEXT = {
  slots: 'Πότε το παίρνετε; Πρωί, μεσημέρι, βράδυ ή νύχτα;',
  dose: 'Πόσο παίρνετε κάθε φορά;',
  meal: 'Πριν, με ή μετά το φαγητό, ή ανεξάρτητα;',
  duration: 'Για πόσο καιρό;',
} as const

/** Short names for the read-back. */
const READBACK_LABEL: Record<string, string> = {
  reason: 'Λόγος',
  prescriber: 'Γιατρός',
  instructions: 'Οδηγίες',
  reminders: 'Υπενθυμίσεις',
}

export interface AddFlowState {
  /** Brand and strength, e.g. "CONCERTA 18 mg". */
  name: string
  regimen: Regimen
  answers: Record<string, string>
  questions: readonly MedicineQuestion[]
  /** What is still to be asked; the first is being asked now. */
  queue: FieldId[]
  stage: 'asking' | 'waiting' | 'done' | 'cancelled'
  /** The current question was already asked again once. */
  retried: boolean
}

export interface AddStep {
  state: AddFlowState
  /** What to say (and show) now; empty while waiting. */
  say: string
  /** Present exactly once: save this entry. */
  save?: { regimen: Regimen; answers: Record<string, string> }
  finished?: 'saved' | 'cancelled'
}

const YES_NO: FieldOption[] = [
  { id: 'yes', label: 'Ναι' },
  { id: 'no', label: 'Όχι' },
]

/** The whole medicine, read back before saving. */
export function readBack(state: AddFlowState): string {
  const parts = [`${state.name}: ${describeRegimen(state.regimen)}.`]
  for (const question of state.questions) {
    const raw = state.answers[question.id]?.trim()
    if (!raw) continue
    const value = question.type === 'choice' ? (question.options?.find((o) => o.id === raw)?.label ?? raw) : raw
    parts.push(`${READBACK_LABEL[question.id] ?? question.label} ${value}.`)
  }
  return parts.join(' ')
}

export function questionFor(state: AddFlowState, field: FieldId): FieldQuestion {
  if (field === 'duplicate') {
    const text = `Το ${state.name} είναι ήδη στα φάρμακά σας. Να προσθέσω δεύτερη καταχώριση ή να σταματήσω;`
    return {
      field,
      text,
      prompt: 'Να προσθέσω δεύτερη καταχώριση ή να σταματήσω;',
      kind: 'options',
      options: [
        { id: 'add', label: 'Δεύτερη καταχώριση' },
        { id: 'stop', label: 'Σταμάτα' },
      ],
    }
  }
  if (field === 'confirm') {
    return { field, text: `${readBack(state)} ${SAVE_QUESTION}`, prompt: SAVE_QUESTION, kind: 'options', options: YES_NO }
  }
  if (field === 'slots') {
    return { field, text: QUESTION_TEXT.slots, prompt: QUESTION_TEXT.slots, kind: 'multi', options: TIME_SLOTS.map(({ id, label }) => ({ id, label })) }
  }
  if (field === 'dose') {
    return { field, text: QUESTION_TEXT.dose, prompt: QUESTION_TEXT.dose, kind: 'text', options: [], maxChars: MAX_DOSE_CHARS }
  }
  if (field === 'meal') {
    return { field, text: QUESTION_TEXT.meal, prompt: QUESTION_TEXT.meal, kind: 'options', options: MEAL_RELATIONS.map(({ id, label }) => ({ id, label })) }
  }
  if (field === 'duration') {
    return {
      field,
      text: QUESTION_TEXT.duration,
      prompt: QUESTION_TEXT.duration,
      kind: 'duration',
      options: DURATION_UNITS.map(({ id, label }) => ({ id, label })),
    }
  }
  const question = state.questions.find((q) => `q:${q.id}` === field)!
  if (question.type === 'choice') {
    return { field, text: question.label, prompt: question.label, kind: 'options', options: [...(question.options ?? [])] }
  }
  return {
    field,
    text: `${question.label} Αν δεν θέλετε να απαντήσετε, πείτε «τίποτα».`,
    prompt: question.label,
    kind: 'text',
    options: [],
    maxChars: MAX_TEXT_CHARS,
  }
}

/**
 * Starts the flow for a chosen medicine. Fields the user already gave
 * (e.g. "add Concerta, one tablet in the morning") are not asked again.
 */
export function startAddFlow({
  name,
  regimen,
  given,
  duplicate,
  questions,
}: {
  name: string
  regimen: Regimen
  given: readonly (keyof Regimen)[]
  duplicate: boolean
  questions: readonly MedicineQuestion[]
}): AddStep {
  const queue: FieldId[] = []
  if (duplicate) queue.push('duplicate')
  if (!given.includes('slots')) queue.push('slots')
  if (!given.includes('dose')) queue.push('dose')
  if (!given.includes('meal')) queue.push('meal')
  if (!given.includes('duration') && !given.includes('unit')) queue.push('duration')
  for (const question of questions) queue.push(`q:${question.id}`)
  queue.push('confirm')
  const state: AddFlowState = { name, regimen, answers: {}, questions, queue, stage: 'asking', retried: false }
  return { state, say: questionFor(state, queue[0]).text }
}

/** The question being asked now, or null when the flow is over. */
export function currentQuestion(state: AddFlowState): FieldQuestion | null {
  if (state.stage === 'done' || state.stage === 'cancelled' || !state.queue.length) return null
  return questionFor(state, state.queue[0])
}

type Applied =
  | { kind: 'next'; state: AddFlowState }
  | { kind: 'finished'; finished: 'saved' | 'cancelled'; state: AddFlowState; say: string; save?: AddStep['save'] }

/** Checks a value for the current field; null when it is not a valid answer to it. */
function apply(state: AddFlowState, question: FieldQuestion, value: unknown): Applied | null {
  const ids = question.options.map((o) => o.id)
  const field = question.field
  const isSkip = typeof value === 'object' && value !== null && (value as { skip?: unknown }).skip === true

  if (field === 'duplicate') {
    if (value === 'add') return { kind: 'next', state }
    if (value === 'stop') return { kind: 'finished', finished: 'cancelled', state: { ...state, stage: 'cancelled' }, say: NOTHING_SAVED }
    return null
  }
  if (field === 'confirm') {
    if (value === 'yes') {
      return {
        kind: 'finished',
        finished: 'saved',
        state: { ...state, stage: 'done' },
        say: `Το ${state.name} αποθηκεύτηκε στα φάρμακά σας.`,
        save: { regimen: state.regimen, answers: state.answers },
      }
    }
    if (value === 'no') return { kind: 'finished', finished: 'cancelled', state: { ...state, stage: 'cancelled' }, say: NOTHING_SAVED }
    return null
  }
  if (field === 'slots') {
    if (!Array.isArray(value) || value.length === 0 || !value.every((v) => typeof v === 'string' && ids.includes(v))) return null
    return { kind: 'next', state: { ...state, regimen: { ...state.regimen, slots: ids.filter((id) => value.includes(id)) } } }
  }
  if (field === 'meal') {
    if (typeof value !== 'string' || !ids.includes(value)) return null
    return { kind: 'next', state: { ...state, regimen: { ...state.regimen, meal: value } } }
  }
  if (field === 'duration') {
    if (typeof value !== 'object' || value === null) return null
    const { ongoing, count, unit } = value as { ongoing?: unknown; count?: unknown; unit?: unknown }
    if (ongoing === true) return { kind: 'next', state: { ...state, regimen: { ...state.regimen, duration: '' } } }
    const n = typeof count === 'number' ? String(count) : count
    if (typeof n !== 'string' || !/^[1-9]\d{0,2}$/.test(n.trim()) || typeof unit !== 'string' || !ids.includes(unit)) return null
    return { kind: 'next', state: { ...state, regimen: { ...state.regimen, duration: n.trim(), unit } } }
  }
  // dose and text questions: the user's own words, or a skip.
  if (question.kind === 'text') {
    if (isSkip) return { kind: 'next', state }
    if (typeof value !== 'string') return null
    const words = value.replace(/\s+/g, ' ').trim()
    if (!words || words.length > (question.maxChars ?? MAX_TEXT_CHARS)) return null
    if (field === 'dose') return { kind: 'next', state: { ...state, regimen: { ...state.regimen, dose: words } } }
    return { kind: 'next', state: { ...state, answers: { ...state.answers, [field.slice(2)]: words } } }
  }
  // choice questions
  if (typeof value !== 'string' || !ids.includes(value)) return null
  return { kind: 'next', state: { ...state, answers: { ...state.answers, [field.slice(2)]: value } } }
}

/**
 * The understood answer to the current question (null when nothing usable
 * was understood). Invalid or missing: the question is asked again once,
 * then the flow waits silently for another answer.
 */
export function answerAddFlow(state: AddFlowState, value: unknown): AddStep {
  const question = currentQuestion(state)
  if (!question) return { state, say: '' } // over: nothing more is saved

  const applied = value === null || value === undefined ? null : apply(state, question, value)
  if (!applied) {
    if (state.stage === 'waiting' || state.retried) return { state: { ...state, stage: 'waiting' }, say: '' }
    return { state: { ...state, retried: true }, say: `${NOT_UNDERSTOOD} ${question.text}` }
  }
  if (applied.kind === 'finished') {
    return { state: applied.state, say: applied.say, finished: applied.finished, ...(applied.save ? { save: applied.save } : {}) }
  }
  const next: AddFlowState = { ...applied.state, queue: applied.state.queue.slice(1), stage: 'asking', retried: false }
  return { state: next, say: questionFor(next, next.queue[0]).text }
}
