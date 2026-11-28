// Voice control of the screen from the assistant bubble (low-vision users).
// Each screen marks its visible actions (buttons, links, fields, tabs) with a
// short Greek label and an id (data-voice-id, data-voice-label; see
// domActions.ts). The assistant sees only those labels and ids, never the
// page. A spoken sentence becomes one command: tap(id), fill(id, value),
// open(route), back, scroll(direction), or close. Every command is checked
// here against the ids on the current screen before anything happens;
// destructive actions always wait for a spoken yes; and when nothing
// matches, nothing is done and the user is asked again: never a guess.
// Pure module (explicit .ts imports) so node:test can run it.

import { normalizeForCheck } from '../agent/safety.ts'
import { isYes } from '../agent/confirmation.ts'

export type ActionKind = 'button' | 'link' | 'field' | 'tab' | 'switch'

export interface ScreenAction {
  id: string
  /** Short Greek label, as on the screen. */
  label: string
  kind: ActionKind
  /** Deleting a medicine or all data, removing a saved medicine, confirming a medicine: always asks first. */
  destructive?: boolean
}

/** Screens that "open" can go to, with their names and other ways of saying them. */
export const OPEN_ROUTES = {
  medicines: { label: 'Τα φάρμακά μου', words: ['φαρμακα μου', 'τα φαρμακα', 'λιστα', 'αρχικη', 'αρχη'] },
  add: { label: 'Προσθήκη φαρμάκου', words: ['προσθηκη', 'προσθεσε φαρμακο', 'νεο φαρμακο', 'προσθηκη φαρμακου'] },
  profile: { label: 'Ρυθμίσεις', words: ['ρυθμισεις', 'προφιλ'] },
  agent: { label: 'Βοηθός', words: ['βοηθο', 'βοηθοσ', 'πληρη βοηθο'] },
} as const
export type OpenRoute = keyof typeof OPEN_ROUTES

export type ScreenCommand =
  | { type: 'tap'; id: string }
  | { type: 'fill'; id: string; value: string }
  | { type: 'open'; route: OpenRoute }
  | { type: 'back' }
  | { type: 'scroll'; direction: 'up' | 'down' }
  /** Closes what is open: a dialog's close button if the screen has one, else the assistant panel. */
  | { type: 'close' }

export type Decision =
  /** Do it now, then say `say` (one sentence). */
  | { kind: 'do'; command: ScreenCommand; say: string }
  /** Destructive: ask `question`, do it only after a spoken yes. */
  | { kind: 'confirm'; command: ScreenCommand; question: string }
  /** A screen command, but nothing on this screen matches (or several do): say it and ask again. Nothing is done. */
  | { kind: 'unknown'; say: string }
  /** Not a screen command: the ordinary assistant answers. */
  | { kind: 'not-command' }

export const MAX_VALUE_CHARS = 100
export const YES_OR_NO = 'Πείτε ναι ή όχι.'
export const CANCELLED = 'Εντάξει, δεν έγινε τίποτα.'
export const ASK_AGAIN = 'Πείτε ξανά τι να κάνω.'

const q = (text: string) => `«${text}»`

// ---- Checking a command (from the local matcher or the model) ----

/** What happens after a command, in one short sentence. */
export function doneText(command: ScreenCommand, actions: readonly ScreenAction[]): string {
  const label = (id: string) => actions.find((a) => a.id === id)?.label ?? id
  switch (command.type) {
    case 'tap':
      return `Πάτησα ${q(label(command.id))}.`
    case 'fill':
      return `Έγραψα ${q(command.value)} στο ${q(label(command.id))}.`
    case 'open':
      return `Άνοιξα ${q(OPEN_ROUTES[command.route].label)}.`
    case 'back':
      return 'Πήγα πίσω.'
    case 'scroll':
      return command.direction === 'down' ? 'Πήγα πιο κάτω.' : 'Πήγα πιο πάνω.'
    case 'close':
      return 'Έκλεισα.'
  }
}

const isOpenRoute = (value: unknown): value is OpenRoute => typeof value === 'string' && Object.hasOwn(OPEN_ROUTES, value)

/**
 * Checks a command against the actions on the current screen. An id that is
 * not on the screen, a fill on something that is not a field, or a missing
 * value does nothing (unknown). Destructive actions need a yes first.
 */
export function checkCommand(command: unknown, actions: readonly ScreenAction[]): Decision {
  if (typeof command !== 'object' || command === null) return { kind: 'unknown', say: `Δεν κατάλαβα. ${ASK_AGAIN}` }
  const c = command as Record<string, unknown>
  let checked: ScreenCommand | null = null
  let target: ScreenAction | undefined
  if (c.type === 'tap' || c.type === 'fill') {
    target = actions.find((a) => a.id === c.id)
    if (!target) return { kind: 'unknown', say: `Δεν βρήκα αυτό το κουμπί σε αυτή την οθόνη. ${ASK_AGAIN}` }
    if (c.type === 'tap') checked = { type: 'tap', id: target.id }
    else {
      const value = typeof c.value === 'string' ? c.value.replace(/\s+/g, ' ').trim() : ''
      if (target.kind !== 'field') return { kind: 'unknown', say: `Στο ${q(target.label)} δεν γράφεται κείμενο. ${ASK_AGAIN}` }
      if (!value || value.length > MAX_VALUE_CHARS) return { kind: 'unknown', say: `Δεν κατάλαβα τι να γράψω. ${ASK_AGAIN}` }
      checked = { type: 'fill', id: target.id, value }
    }
  } else if (c.type === 'open') {
    if (!isOpenRoute(c.route)) return { kind: 'unknown', say: `Δεν βρήκα αυτή την οθόνη. ${ASK_AGAIN}` }
    checked = { type: 'open', route: c.route }
  } else if (c.type === 'back' || c.type === 'close') {
    checked = { type: c.type }
  } else if (c.type === 'scroll') {
    if (c.direction !== 'up' && c.direction !== 'down') return { kind: 'unknown', say: `Δεν κατάλαβα. ${ASK_AGAIN}` }
    checked = { type: 'scroll', direction: c.direction }
  }
  if (!checked) return { kind: 'unknown', say: `Δεν κατάλαβα. ${ASK_AGAIN}` }
  if (target?.destructive) return { kind: 'confirm', command: checked, question: `Να πατήσω ${q(target.label)}; ${YES_OR_NO}` }
  return { kind: 'do', command: checked, say: doneText(checked, actions) }
}

// ---- Understanding a sentence locally ----

/** A word without accents, lowercase, final σ as σ (as normalizeForCheck). */
const norm = (word: string) => normalizeForCheck(word)

/** Little words that say nothing about which action is meant (normalized like the speech). */
const FILLER_WORDS = [
  'το', 'τη', 'την', 'τον', 'τα', 'τις', 'τους', 'ο', 'η', 'οι', 'του', 'της', 'των',
  'στο', 'στη', 'στην', 'στον', 'στα', 'στις', 'σε', 'μου', 'σου', 'ενα', 'μια', 'μιαν',
  'κουμπι', 'κουμπακι', 'επιλογη', 'πεδιο', 'καρτελα', 'συνδεσμο', 'παρακαλω', 'λιγο', 'εκει', 'αυτο', 'αυτη',
]
const FILLER = new Set(FILLER_WORDS.map((w) => normalizeForCheck(w)))

/** A rough Greek stem: inflected forms ("αναζήτηση", "αναζήτησης") share it. */
function stem(word: string): string {
  return word.length <= 4 ? word : word.slice(0, Math.max(4, word.length - 2))
}

const significant = (text: string) =>
  normalizeForCheck(text)
    .split(' ')
    .filter((w) => w && !FILLER.has(w))

/** How well spoken words name a label: 0 none; otherwise higher is better. Every spoken word must be in the label. */
function matchScore(spoken: readonly string[], label: string): number {
  if (!spoken.length) return 0
  const words = significant(label)
  if (!words.length) return 0
  const hits = spoken.filter((w) => words.some((l) => l === w || stem(l) === stem(w) || (w.length >= 4 && l.startsWith(stem(w))) || (l.length >= 4 && w.startsWith(stem(l)))))
  if (hits.length < spoken.length) return 0
  // A full name beats a partial one ("αναζήτηση με όνομα" vs "αναζήτηση").
  return hits.length * 10 - (words.length - hits.length)
}

/** The one action the words name, or why there is none. */
function findAction(target: string, actions: readonly ScreenAction[], kinds?: readonly ActionKind[], shown = target): ScreenAction | { none: string } {
  const spoken = significant(target)
  const pool = kinds ? actions.filter((a) => kinds.includes(a.kind)) : actions
  const scored = pool.map((a) => ({ a, score: matchScore(spoken, a.label) })).filter((s) => s.score > 0)
  if (!scored.length) return { none: `Δεν βρήκα ${q(shown.trim())} σε αυτή την οθόνη. ${ASK_AGAIN}` }
  const best = Math.max(...scored.map((s) => s.score))
  const top = scored.filter((s) => s.score === best)
  if (top.length > 1) {
    const names = top.slice(0, 3).map((s) => q(s.a.label)).join(', ')
    return { none: `Βρήκα περισσότερα από ένα: ${names}. Ποιο να πατήσω;` }
  }
  return top[0].a
}

function findRoute(target: string): OpenRoute | null {
  const said = normalizeForCheck(target)
  const words = significant(target).join(' ')
  for (const [route, def] of Object.entries(OPEN_ROUTES) as [OpenRoute, (typeof OPEN_ROUTES)[OpenRoute]][]) {
    const names = [def.label, ...def.words].map((w) => normalizeForCheck(w))
    if (names.some((w) => said === w || words === w || said.endsWith(w) || words.includes(w))) return route
  }
  return null
}

const TAP_VERBS = /^(?:πατα|πατησε|πατηστε|παταω|πατω|πιεσε|αγγιξε|επελεξε|επιλεξε|διαλεξε|κανε κλικ(?: σ\S*)?|ενεργοποιησε|απενεργοποιησε|κλικ)\s+(.+)$/
const OPEN_VERBS = /^(?:ανοιξε|ανοιξτε|πηγαινε|παμε|δειξε|δειξτε|θελω)\s+(?:μου\s+)?(?:σ\S*\s+)?(.+)$/
const FILL_VERBS = /^(?:γραψε|γραψτε|πληκτρολογησε|συμπληρωσε|βαλε|ψαξε|αναζητησε)\s+(.+)$/
const BACK = /^(?:πισω|γυρνα πισω|γυρισε πισω|πηγαινε πισω|παμε πισω|επιστροφη|προηγουμενο|προηγουμενη οθονη)$/
const CLOSE = /^(?:κλεισε|κλειστε|κλεισιμο|κλεισε το(?: παραθυρο)?|κλεισε τον βοηθο)$/
const DOWN = /^(?:κατεβα|κατεβασε|πιο κατω|κυλησε κατω|κυλισε κατω|παμε κατω|πηγαινε κατω|κατω)$/
const UP = /^(?:ανεβα|ανεβασε|πιο πανω|κυλησε πανω|κυλισε πανω|παμε πανω|πηγαινε πανω|πανω)$/
/** "γράψε <τιμή> στο <πεδίο>": the last "στο/στην/…" splits the value from the field. */
const INTO = /^(.+)\s+(?:στο|στη|στην|στον|στα|μεσα στο|μεσα στην)\s+(.+)$/

/** The original words of `text`, for keeping a value as said ("Concerta", not "concerta"). */
function originalWords(text: string): { raw: string; norm: string }[] {
  return text
    .split(/\s+/)
    .map((raw) => ({ raw: raw.replace(/^[«"'(]+|[»"').,;!?]+$/g, ''), norm: norm(raw) }))
    .filter((w) => w.norm)
}

/** The last words of the original text that correspond to `normalizedTail`, as the user said them. */
function asSaid(text: string, normalizedTail: string): string {
  const n = normalizedTail.split(' ').filter(Boolean).length
  return originalWords(text).slice(-n).map((w) => w.raw).join(' ')
}

/**
 * The command a sentence asks for, checked against the current screen.
 * Sentences that are not screen commands go to the assistant as usual.
 */
export function interpretCommand(text: string, actions: readonly ScreenAction[]): Decision {
  const said = normalizeForCheck(text)
  if (!said) return { kind: 'not-command' }

  if (BACK.test(said)) return checkCommand({ type: 'back' }, actions)
  if (CLOSE.test(said)) return checkCommand({ type: 'close' }, actions)
  if (DOWN.test(said)) return checkCommand({ type: 'scroll', direction: 'down' }, actions)
  if (UP.test(said)) return checkCommand({ type: 'scroll', direction: 'up' }, actions)

  const fill = said.match(FILL_VERBS)
  if (fill) {
    const words = originalWords(text).slice(1) // without the verb
    const fields = actions.filter((a) => a.kind === 'field')
    const into = fill[1].match(INTO)
    if (into) {
      const found = findAction(into[2], fields, undefined, asSaid(text, into[2]))
      if ('none' in found) return { kind: 'unknown', say: found.none }
      const valueCount = into[1].split(' ').length
      const value = words.slice(0, valueCount).map((w) => w.raw).join(' ')
      return checkCommand({ type: 'fill', id: found.id, value }, actions)
    }
    // No field named: only when the screen has exactly one field.
    if (fields.length === 1) return checkCommand({ type: 'fill', id: fields[0].id, value: words.map((w) => w.raw).join(' ') }, actions)
    if (!fields.length) return { kind: 'unknown', say: `Δεν υπάρχει πεδίο για γράψιμο σε αυτή την οθόνη. ${ASK_AGAIN}` }
    return { kind: 'unknown', say: `Σε ποιο πεδίο να το γράψω; ${fields.map((f) => q(f.label)).join(', ')}.` }
  }

  const open = said.match(OPEN_VERBS)
  if (open) {
    const route = findRoute(open[1])
    if (route) return checkCommand({ type: 'open', route }, actions)
    // "άνοιξε τη δοσολογία": something on this screen.
    const found = findAction(open[1], actions, undefined, asSaid(text, open[1]))
    if ('none' in found) return { kind: 'unknown', say: found.none }
    return checkCommand({ type: 'tap', id: found.id }, actions)
  }

  const tap = said.match(TAP_VERBS)
  if (tap) {
    const found = findAction(tap[1], actions, undefined, asSaid(text, tap[1]))
    if ('none' in found) return { kind: 'unknown', say: found.none }
    return checkCommand({ type: 'tap', id: found.id }, actions)
  }

  // Only a label, said on its own ("αναζήτηση με όνομα"): that action, if it is exactly one.
  const exact = actions.filter((a) => normalizeForCheck(a.label) === said)
  if (exact.length === 1) return checkCommand({ type: 'tap', id: exact[0].id }, actions)

  return { kind: 'not-command' }
}

/** The answer to a destructive action's question: yes, no, or something else (the question is dropped). */
export function confirmAnswer(text: string): 'yes' | 'no' | 'other' {
  if (isYes(text)) return 'yes'
  const said = normalizeForCheck(text)
  if (/^(?:οχι|οχι ευχαριστω|μη|μην|μην το κανεισ|ακυρο|ακυρωσε|ασ? το|σταματα|οχι οχι)$/.test(said)) return 'no'
  return 'other'
}
