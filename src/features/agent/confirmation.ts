// Spoken confirmation for changes to the user's saved medicines, enforced in
// the browser: the model can ask for a change, but it is saved only after the
// app itself asked the question and the user's very next message was a yes.
// Pure module (explicit .ts imports) so node:test can run it.
//
//   1. A tool asks for a change: it is staged with its Greek question.
//   2. The turn ends: deliver() hands the question to the screen, which
//      speaks it. Only now does the change count as asked.
//   3. The user's next message: a plain yes approves it; anything else drops it.
//   4. The model calls the tool again for the same target: the change the
//      user heard (not the new arguments) is returned for saving.

import { normalizeForCheck } from './safety.ts'

const YES_WORDS = new Set([
  'ναι', 'ναιναι', 'σωστα', 'σωστο', 'ενταξει', 'βεβαια', 'βεβαιωσ', 'μαλιστα', 'ακριβωσ',
  'οκ', 'οκει', 'ok', 'okay', 'yes',
])
/** Allowed around a yes word: "ναι, αποθήκευσέ το παρακαλώ". */
const FILLER_WORDS = new Set([
  'παρακαλω', 'το', 'τα', 'ετσι', 'ειναι', 'και', 'κανε', 'αποθηκευσε', 'προσθεσε', 'αφαιρεσε', 'σβησε',
])

/**
 * A plain yes: only yes words and harmless fillers, at least one yes word.
 * "ναι αλλά το βράδυ" or "ναι όχι" are not a yes.
 */
export function isYes(text: string): boolean {
  const words = normalizeForCheck(text).split(' ').filter(Boolean)
  return (
    words.length > 0 &&
    words.length <= 6 &&
    words.some((w) => YES_WORDS.has(w)) &&
    words.every((w) => YES_WORDS.has(w) || FILLER_WORDS.has(w))
  )
}

export type ChangeRequest<A> = { approved: true; action: A } | { approved: false; question: string }

export interface Confirmations<A> {
  /** Call with the user's words at the start of every user turn. */
  userTurn(text: string): void
  /** Stages a change and its question, replacing any other pending change. */
  ask(target: string, question: string, action: A): ChangeRequest<A>
  /** Returns the approved change for this target, or stages it like ask(). */
  request(target: string, question: string, action: A): ChangeRequest<A>
  /** The staged question, once: the caller must speak it. Null when there is none. */
  deliver(): string | null
}

interface Pending<A> {
  target: string
  question: string
  action: A
  state: 'staged' | 'asked' | 'approved'
}

/** One pending change at a time, for one conversation. */
export function createConfirmations<A>(): Confirmations<A> {
  let pending: Pending<A> | null = null

  function ask(target: string, question: string, action: A): ChangeRequest<A> {
    pending = { target, question, action, state: 'staged' }
    return { approved: false, question }
  }

  return {
    userTurn(text) {
      // An approval is good for the turn right after the question, no later.
      if (pending?.state === 'asked' && isYes(text)) pending.state = 'approved'
      else pending = null
    },
    ask,
    request(target, question, action) {
      if (pending?.state === 'approved' && pending.target === target) {
        const approved = pending.action
        pending = null
        return { approved: true, action: approved }
      }
      return ask(target, question, action)
    },
    deliver() {
      if (pending?.state !== 'staged') return null
      pending.state = 'asked'
      return pending.question
    },
  }
}
