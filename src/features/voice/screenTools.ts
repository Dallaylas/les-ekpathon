// The model's two screen tools, for sentences the local matcher did not
// take (screenActions.interpretCommand): screen_actions lists the labels and
// ids on the current screen, screen_action does one of them. The model only
// names an action; checkCommand verifies it against the screen, and a
// destructive action waits for the user's spoken yes through the same
// confirmations as medicine changes (confirmation.ts).
// Pure module (dependencies passed in) so node:test can run it.

import type { Confirmations } from '../agent/confirmation.ts'
import { OPEN_ROUTES, checkCommand, doneText, type ScreenAction, type ScreenCommand } from './screenActions.ts'

export interface ScreenToolDeps<P> {
  confirmations: Confirmations<P>
  /** "Φωνητικός έλεγχος παντού" is on, and this is the bubble (not the full-page assistant). */
  enabled: () => boolean
  /** The actions on the current screen. */
  actions: () => ScreenAction[]
  /** Carries out a checked command; false if its element went away. */
  perform: (command: ScreenCommand) => boolean
  /** Wraps a command as a pending change, and back. */
  wrap: (command: ScreenCommand) => P
  unwrap: (change: P) => ScreenCommand | null
}

const OFF = {
  error: 'voice_control_off',
  say: 'Ο φωνητικός έλεγχος της οθόνης είναι ανενεργός. Ενεργοποιήστε τον στις Ρυθμίσεις.',
}

/** The same action, for matching a yes to the question that was asked. */
const targetOf = (command: ScreenCommand) => `screen:${JSON.stringify(command)}`

export function createScreenTools<P>(deps: ScreenToolDeps<P>) {
  return {
    screen_actions() {
      if (!deps.enabled()) return OFF
      return {
        actions: deps.actions().map(({ id, label, kind, destructive }) => ({ id, label, kind, ...(destructive ? { asks_first: true } : {}) })),
        routes: Object.entries(OPEN_ROUTES).map(([route, def]) => ({ route, label: def.label })),
      }
    },

    screen_action(args: Record<string, unknown>) {
      if (!deps.enabled()) return OFF
      const actions = deps.actions()
      const decision = checkCommand({ ...args, type: args.action ?? args.type }, actions)
      if (decision.kind === 'unknown' || decision.kind === 'not-command') {
        return {
          status: 'no_match',
          say: decision.kind === 'unknown' ? decision.say : '',
          note: 'Nothing was done. Say exactly the "say" text and ask the user again. Never pick another action yourself.',
        }
      }
      if (decision.kind === 'confirm') {
        const change = deps.confirmations.request(targetOf(decision.command), decision.question, deps.wrap(decision.command))
        if (!change.approved) {
          return {
            status: 'confirmation_needed',
            question: decision.question,
            then: 'If the user says yes, call screen_action again with the same arguments.',
          }
        }
        const approved = deps.unwrap(change.action)
        if (!approved) return { error: 'not_confirmed' }
        return deps.perform(approved) ? { status: 'done', say: doneText(approved, actions) } : { status: 'gone', say: 'Αυτό δεν υπάρχει πια στην οθόνη.' }
      }
      return deps.perform(decision.command) ? { status: 'done', say: decision.say } : { status: 'gone', say: 'Αυτό δεν υπάρχει πια στην οθόνη.' }
    },
  }
}
