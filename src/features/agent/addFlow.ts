// Adding a medicine by voice, run by the browser from the moment the
// medicine is chosen: it asks only two questions, the times and then the dose
// (ASKED_FIELDS), reads them back, and saves only on a clear yes. Meal,
// duration, MEDICINE_QUESTIONS and reminders are not asked: they are saved
// empty, unless the user already said a meal or a duration when asking to add. The model only helps
// understand an answer (fieldClient.ts); every value is checked here, and
// dose and free-text answers are kept exactly as the user said them.
// Pure module (explicit .ts imports) so node:test can run it.

import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS, type MedicineQuestion } from '../../data/placeholders.ts'
import type { Regimen } from '../medication/regimen'
import { MAX_DOSE_CHARS, describeRegimen } from './schedule.ts'
import { normalizeForCheck } from './safety.ts'
import { isYes } from './confirmation.ts'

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

/**
 * The only details the flow asks for, in order. Meal and duration
 * (QUESTION_TEXT) and MEDICINE_QUESTIONS stay defined so they can come back,
 * but they are never queued.
 */
export const ASKED_FIELDS = ['slots', 'dose'] as const

export interface AddFlowState {
  /** Brand and strength, e.g. "CONCERTA 18 mg". */
  name: string
  regimen: Regimen
  answers: Record<string, string>
  /** MEDICINE_QUESTIONS the q: fields refer to; empty now, since they are not asked. */
  questions: readonly MedicineQuestion[]
  /** What is still to be asked; the first is being asked now. */
  queue: FieldId[]
  /** Fields already answered or skipped, in order: "πίσω" goes back through them. */
  asked?: FieldId[]
  /** 'cancelling': "ακύρωσε" was said and the flow waits for a spoken yes or no. */
  stage: 'asking' | 'waiting' | 'cancelling' | 'done' | 'cancelled'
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

/**
 * The medicine read back before saving: its name, the times and the dose.
 * Skipped fields are empty, so they are never mentioned; a meal or duration
 * the user said when asking to add is saved, so it is read back too.
 */
export function readBack(state: AddFlowState): string {
  return `${state.name}: ${describeRegimen(state.regimen)}.`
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
 * Starts the flow for a chosen medicine: the times, then the dose, then the
 * read-back. A field the user already gave (e.g. "add Concerta, one tablet in
 * the morning") is not asked again; times and dose both given go straight to
 * the read-back. Everything else is saved empty (meal null, duration and unit
 * empty, no answers), except a meal or duration the user already said.
 */
export function startAddFlow({
  name,
  regimen,
  given,
  duplicate,
}: {
  name: string
  regimen: Regimen
  given: readonly (keyof Regimen)[]
  duplicate: boolean
}): AddStep {
  const queue: FieldId[] = []
  if (duplicate) queue.push('duplicate')
  for (const field of ASKED_FIELDS) if (!given.includes(field)) queue.push(field)
  queue.push('confirm')
  const saidDuration = given.includes('duration') || given.includes('unit')
  const kept: Regimen = {
    ...regimen,
    meal: given.includes('meal') ? regimen.meal : null,
    duration: saidDuration ? regimen.duration : '',
    unit: saidDuration ? regimen.unit : '',
  }
  const state: AddFlowState = { name, regimen: kept, answers: {}, questions: [], queue, stage: 'asking', retried: false }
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
  const next: AddFlowState = {
    ...applied.state,
    queue: applied.state.queue.slice(1),
    asked: [...(applied.state.asked ?? []), question.field],
    stage: 'asking',
    retried: false,
  }
  return { state: next, say: questionFor(next, next.queue[0]).text }
}

// ---- Voice commands inside the flow: skip, back, cancel ----

export type AddCommand = 'skip' | 'back' | 'cancel'

/** Said (accent-insensitive, alone or with a word or two around them): what each command answers to. */
const COMMAND_WORDS: Record<AddCommand, readonly string[]> = {
  skip: [
    'επόμενο', 'επόμενη', 'επόμενη ερώτηση', 'παράλειψε', 'παράλειψη', 'παράλειψέ το', 'προσπέρασε', 'προσπέρασέ το',
    'παρακάτω', 'πάμε παρακάτω', 'πάμε στο επόμενο', 'πήγαινε στο επόμενο', 'άλλη ερώτηση', 'skip', 'next',
  ],
  back: ['πίσω', 'πήγαινε πίσω', 'γύρνα πίσω', 'γύρισε πίσω', 'προηγούμενο', 'προηγούμενη', 'προηγούμενη ερώτηση'],
  cancel: ['ακύρωσε', 'ακύρωση', 'ακύρωσέ το', 'ακύρωσε την προσθήκη', 'σταμάτα την προσθήκη', 'άκυρο', 'cancel'],
}
const COMMAND_SETS = Object.fromEntries(
  Object.entries(COMMAND_WORDS).map(([command, words]) => [command, new Set(words.map((w) => normalizeForCheck(w)))]),
) as Record<AddCommand, Set<string>>
/** Allowed around a command: "επόμενο παρακαλώ", "εντάξει, πίσω". */
const COMMAND_FILLER = new Set(['παρακαλω', 'εντασει', 'ενταξει', 'λοιπον', 'ναι', 'το', 'αυτο', 'αυτη', 'ερωτηση'].map((w) => normalizeForCheck(w)))

/** The flow command in what the user said, or null (then it is an answer to the question). */
export function addCommand(text: string): AddCommand | null {
  const said = normalizeForCheck(text)
  if (!said) return null
  const core = said
    .split(' ')
    .filter((w) => !COMMAND_FILLER.has(w))
    .join(' ')
  for (const command of ['skip', 'back', 'cancel'] as const) {
    if (COMMAND_SETS[command].has(said) || COMMAND_SETS[command].has(core)) return command
  }
  return null
}

export const NOT_SKIPPABLE = 'Αυτή η ερώτηση δεν παραλείπεται.'
export const FIRST_QUESTION = 'Είμαστε στην πρώτη ερώτηση.'
export const cancelQuestion = (name: string) => `Να ακυρώσω την προσθήκη του ${name}; Πείτε ναι ή όχι.`

/** The current field saved empty (a skipped step). */
function emptied(state: AddFlowState, field: FieldId): AddFlowState {
  if (field === 'slots') return { ...state, regimen: { ...state.regimen, slots: [] } }
  if (field === 'dose') return { ...state, regimen: { ...state.regimen, dose: '' } }
  if (field === 'meal') return { ...state, regimen: { ...state.regimen, meal: null } }
  if (field === 'duration') return { ...state, regimen: { ...state.regimen, duration: '' } }
  if (field.startsWith('q:')) {
    const { [field.slice(2)]: _skipped, ...answers } = state.answers
    return { ...state, answers }
  }
  return state
}

/**
 * "επόμενο" / "παράλειψε": the current step (the times or the dose) is saved
 * empty and the next question is read. "πίσω": one step back. "ακύρωσε": asks first (answerCancel).
 * The duplicate and the final save questions are not skipped: the save always
 * needs a spoken yes.
 */
export function commandAddFlow(state: AddFlowState, command: AddCommand): AddStep {
  const question = currentQuestion(state)
  if (!question) return { state, say: '' }
  if (command === 'cancel') return { state: { ...state, stage: 'cancelling' }, say: cancelQuestion(state.name) }
  if (command === 'back') {
    const asked = state.asked ?? []
    const previous = asked.at(-1)
    if (!previous) return { state: { ...state, stage: 'asking', retried: false }, say: `${FIRST_QUESTION} ${question.text}` }
    const next: AddFlowState = { ...state, queue: [previous, ...state.queue], asked: asked.slice(0, -1), stage: 'asking', retried: false }
    return { state: next, say: questionFor(next, previous).text }
  }
  // skip
  if (question.field === 'confirm' || question.field === 'duplicate') {
    return { state: { ...state, stage: 'asking' }, say: `${NOT_SKIPPABLE} ${question.text}` }
  }
  const skipped = emptied(state, question.field)
  const next: AddFlowState = {
    ...skipped,
    queue: skipped.queue.slice(1),
    asked: [...(skipped.asked ?? []), question.field],
    stage: 'asking',
    retried: false,
  }
  return { state: next, say: questionFor(next, next.queue[0]).text }
}

/** The answer to "Να ακυρώσω την προσθήκη;": yes cancels (nothing saved), no goes back to the question, anything else asks again. */
export function answerCancel(state: AddFlowState, text: string): AddStep {
  if (state.stage !== 'cancelling') return { state, say: '' }
  if (isYes(text)) return { state: { ...state, stage: 'cancelled' }, say: NOTHING_SAVED, finished: 'cancelled' }
  const said = normalizeForCheck(text)
  if (/^(?:οχι|οχι ευχαριστω|μη|μην|συνεχισε|συνεχεια|οχι συνεχισε)$/.test(said)) {
    const back: AddFlowState = { ...state, stage: 'asking', retried: false }
    return { state: back, say: questionFor(back, back.queue[0]).text }
  }
  return { state, say: cancelQuestion(state.name) }
}
