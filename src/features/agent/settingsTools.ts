// The voice assistant's settings tools: get_settings and update_settings.
// Only these four values, nothing else: the card's reading mode, vibration,
// voice help, and the vision level (text size). Pure module (dependencies
// passed in, explicit .ts imports) so node:test can run it.
//
// Reading mode, vibration and vision levels 1-3 apply at once. Turning voice
// help off, switching it between blind and low-vision, and removing the
// vision need (level 0) wait for the user's spoken yes (confirmation.ts).

import type { ToolHandler } from './agent.ts'
import type { Confirmations } from './confirmation.ts'

export type CardModeSetting = 'auto' | 'simple' | 'detailed'
export type AssistantModeSetting = 'off' | 'blind' | 'low-vision'
export type VisionLevel = 0 | 1 | 2 | 3

/** What get_settings returns. Nothing else (no keys or server values) is ever exposed. */
export interface SettingsValues {
  card_mode: CardModeSetting
  vibrate: boolean
  assistant_mode: AssistantModeSetting
  vision_level: VisionLevel
}

export type SettingsPatch = Partial<SettingsValues>

/** A settings change waiting for the user's spoken yes. */
export interface SettingsChange {
  kind: 'settings'
  patch: SettingsPatch
}

export interface SettingsDeps<C> {
  confirmations: Confirmations<C | SettingsChange>
  read: () => SettingsValues
  write: (patch: SettingsPatch) => void
}

const CARD_MODES: readonly CardModeSetting[] = ['auto', 'simple', 'detailed']
const ASSISTANT_MODES: readonly AssistantModeSetting[] = ['off', 'blind', 'low-vision']
const FIELDS = ['card_mode', 'vibrate', 'assistant_mode', 'vision_level'] as const

/** Plain Greek for each value: what the assistant says, never the field name or the internal value. */
export const SPOKEN = {
  card_mode: { auto: 'κάρτα ανάλογα με το προφίλ σας', simple: 'κάρτα σε απλή μορφή', detailed: 'κάρτα σε αναλυτική μορφή' },
  vibrate: { true: 'δόνηση ενεργή', false: 'δόνηση κλειστή' },
  assistant_mode: {
    off: 'φωνητική βοήθεια κλειστή',
    blind: 'φωνητικός βοηθός σε όλη την οθόνη',
    'low-vision': 'κουμπί «Βοηθός» πάνω από την εφαρμογή',
  },
  vision_level: {
    0: 'κανονικό μέγεθος γραμμάτων',
    1: 'λίγο μεγαλύτερα γράμματα',
    2: 'μεγαλύτερα γράμματα',
    3: 'τα μεγαλύτερα γράμματα',
  },
} as const

function spoken(patch: SettingsPatch): Record<string, string> {
  const out: Record<string, string> = {}
  if (patch.card_mode !== undefined) out.card_mode = SPOKEN.card_mode[patch.card_mode]
  if (patch.vibrate !== undefined) out.vibrate = SPOKEN.vibrate[`${patch.vibrate}`]
  if (patch.assistant_mode !== undefined) out.assistant_mode = SPOKEN.assistant_mode[patch.assistant_mode]
  if (patch.vision_level !== undefined) out.vision_level = SPOKEN.vision_level[patch.vision_level]
  return out
}

/** Checks every field against its allowed values. Unknown fields are an error, and then nothing is changed. */
export function parseSettingsPatch(args: Record<string, unknown>): { patch: SettingsPatch } | { error: string } {
  const unknown = Object.keys(args).filter((key) => !(FIELDS as readonly string[]).includes(key))
  if (unknown.length) return { error: `unknown_field: ${unknown.join(', ')}` }

  const patch: SettingsPatch = {}
  const { card_mode, vibrate, assistant_mode, vision_level } = args
  if (card_mode !== undefined) {
    if (!CARD_MODES.includes(card_mode as CardModeSetting)) return { error: 'card_mode_must_be_auto_simple_or_detailed' }
    patch.card_mode = card_mode as CardModeSetting
  }
  if (vibrate !== undefined) {
    if (typeof vibrate !== 'boolean') return { error: 'vibrate_must_be_true_or_false' }
    patch.vibrate = vibrate
  }
  if (assistant_mode !== undefined) {
    if (!ASSISTANT_MODES.includes(assistant_mode as AssistantModeSetting)) {
      return { error: 'assistant_mode_must_be_off_blind_or_low-vision' }
    }
    patch.assistant_mode = assistant_mode as AssistantModeSetting
  }
  if (vision_level !== undefined) {
    if (vision_level !== 0 && vision_level !== 1 && vision_level !== 2 && vision_level !== 3) {
      return { error: 'vision_level_must_be_0_1_2_or_3' }
    }
    patch.vision_level = vision_level
  }
  if (Object.keys(patch).length === 0) return { error: 'nothing_to_change' }
  return { patch }
}

/** Splits a patch into what applies at once and what needs the user's yes. */
export function splitPatch(patch: SettingsPatch, current: SettingsValues) {
  const now: SettingsPatch = {}
  const confirm: SettingsPatch = {}
  const clauses: string[] = []

  if (patch.card_mode !== undefined) now.card_mode = patch.card_mode
  if (patch.vibrate !== undefined) now.vibrate = patch.vibrate

  const mode = patch.assistant_mode
  if (mode !== undefined && mode !== current.assistant_mode) {
    if (mode === 'off') {
      confirm.assistant_mode = mode
      clauses.push('κλείσω τη φωνητική βοήθεια')
    } else if (current.assistant_mode !== 'off') {
      // blind ↔ low-vision
      confirm.assistant_mode = mode
      clauses.push(
        mode === 'blind'
          ? 'αλλάξω τη φωνητική βοήθεια σε φωνητικό βοηθό σε όλη την οθόνη'
          : 'αλλάξω τη φωνητική βοήθεια σε κουμπί «Βοηθός» πάνω από την εφαρμογή',
      )
    } else {
      now.assistant_mode = mode // turning voice help on
    }
  }

  const level = patch.vision_level
  if (level !== undefined && level !== current.vision_level) {
    if (level === 0) {
      confirm.vision_level = 0
      clauses.push('αφαιρέσω την ανάγκη όρασης από το προφίλ σας, ώστε τα γράμματα να γίνουν κανονικού μεγέθους')
    } else {
      now.vision_level = level
    }
  }

  const question = clauses.length ? `Να ${clauses.join(' και να ')}; Πείτε ναι ή όχι.` : null
  return { now, confirm, question }
}

const isEmpty = (patch: SettingsPatch) => Object.keys(patch).length === 0

export function createSettingsTools<C>(deps: SettingsDeps<C>): Record<'get_settings' | 'update_settings', ToolHandler> {
  return {
    get_settings() {
      const values = deps.read()
      return {
        card_mode: values.card_mode,
        vibrate: values.vibrate,
        assistant_mode: values.assistant_mode,
        vision_level: values.vision_level,
        spoken: spoken(values),
      }
    },

    update_settings(args) {
      const parsed = parseSettingsPatch(args)
      if ('error' in parsed) return parsed
      const { now, confirm, question } = splitPatch(parsed.patch, deps.read())

      if (!isEmpty(now)) deps.write(now)
      const changed = isEmpty(now) ? {} : { changed: spoken(now) }

      if (!question) {
        return isEmpty(now) ? { status: 'unchanged', already: spoken(parsed.patch) } : { status: 'changed', ...changed }
      }

      // The target names the exact values, so a yes approves only what was asked.
      const target = `settings:${JSON.stringify(confirm)}`
      const change = deps.confirmations.request(target, question, { kind: 'settings', patch: confirm })
      if (!change.approved) {
        return {
          status: 'confirmation_needed',
          question,
          ...changed,
          then: 'If the user says yes, call update_settings again with the same values.',
        }
      }
      const approved = (change.action as SettingsChange).patch
      deps.write(approved)
      return { status: 'changed', changed: { ...spoken(now), ...spoken(approved) } }
    },
  }
}
