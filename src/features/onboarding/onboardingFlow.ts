// First launch, as data: the screens, what each answer sets, the four
// blocks and the profile they make, the options a spoken answer is matched
// against (by the model, see chooseClient.ts), and where the app goes afterwards. Pure module (explicit .ts imports) so
// node:test can run it; OnboardingScreen.tsx draws it and speaks it.
//
//   voice    "Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;"
//   sight    "Βλέπετε καθόλου;"             only after "Ναι, θέλω"
//   describe "Θέλετε να σας περιγράφω…"      only after "Καθόλου"
//   blocks   "Τι σας βοηθά;"                 the four blocks, then "Συνέχεια"

import type { ChoiceOption } from './chooseClient.ts'
import type { AssistantMode } from '../settings/settingsStore'
import type { Intensity, NeedId, Profile } from '../../types'

export type Step = 'voice' | 'sight' | 'describe' | 'blocks'
export type BlockId = 'easy-read' | 'audio' | 'visibility' | 'interaction'
export type Sight = 'none' | 'little' | 'normal'

export const YES = 'Ναι, θέλω'
export const NO = 'Όχι, τώρα όχι'
export const CONTINUE = 'Συνέχεια'

export const QUESTIONS: Record<Exclude<Step, 'blocks'>, string> = {
  voice: 'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;',
  sight: 'Βλέπετε καθόλου;',
  describe: 'Θέλετε να σας περιγράφω τα κουμπιά και τα στοιχεία της οθόνης;',
}
export const BLOCKS_TITLE = 'Τι σας βοηθά;'

export const SIGHT_CHOICES: readonly { id: Sight; label: string }[] = [
  { id: 'none', label: 'Καθόλου' },
  { id: 'little', label: 'Λίγο' },
  { id: 'normal', label: 'Κανονικά' },
]

export interface Block {
  id: BlockId
  name: string
  text: string
  /** Read back after a toggle: "Η Ευκολία Χειρισμού είναι ενεργή." */
  on: string
  off: string
}

export const BLOCKS: readonly Block[] = [
  {
    id: 'easy-read',
    name: 'Κείμενο σε Απλή Μορφή',
    text: 'Πιο απλές λέξεις και μικρότερες προτάσεις.',
    on: 'Το Κείμενο σε Απλή Μορφή είναι ενεργό.',
    off: 'Το Κείμενο σε Απλή Μορφή είναι ανενεργό.',
  },
  {
    id: 'audio',
    name: 'Αναγνώστης Οθόνης',
    text: 'Οι οδηγίες διαβάζονται φωναχτά.',
    on: 'Ο Αναγνώστης Οθόνης είναι ενεργός.',
    off: 'Ο Αναγνώστης Οθόνης είναι ανενεργός.',
  },
  {
    id: 'visibility',
    name: 'Υψηλή Αντίθεση',
    text: 'Μεγαλύτερα γράμματα και πιο έντονα χρώματα.',
    on: 'Η Υψηλή Αντίθεση είναι ενεργή.',
    off: 'Η Υψηλή Αντίθεση είναι ανενεργή.',
  },
  {
    id: 'interaction',
    name: 'Ευκολία Χειρισμού',
    text: 'Μεγαλύτερα κουμπιά και λιγότερα βήματα.',
    on: 'Η Ευκολία Χειρισμού είναι ενεργή.',
    off: 'Η Ευκολία Χειρισμού είναι ανενεργή.',
  },
]

export interface FlowState {
  step: Step
  /** Answered "Ναι, θέλω": the assistant is on and the next screens are read aloud. */
  voice: boolean
  /** The microphone is on: from the first touch (after the question is read) until "Όχι, τώρα όχι". */
  micOn: boolean
  assistantMode: AssistantMode
  /** Vision level from the sight question (null if not asked). */
  sightVision: Intensity | null
  describeScreen: boolean
  blocks: BlockId[]
}

/** Side effects an answer asks for; the screen performs them. */
export type Effect = 'unlock-speech' | 'start-microphone'

export const INITIAL: FlowState = {
  step: 'voice',
  voice: false,
  micOn: false,
  assistantMode: 'off',
  sightVision: null,
  describeScreen: false,
  blocks: [],
}

export type Action =
  | { type: 'mic-on' }
  | { type: 'voice-yes' }
  | { type: 'voice-no' }
  | { type: 'sight'; sight: Sight }
  | { type: 'describe'; yes: boolean }
  | { type: 'toggle'; block: BlockId }
  | { type: 'back' }

export function next(state: FlowState, action: Action): { state: FlowState; effects: Effect[] } {
  switch (action.type) {
    case 'mic-on':
      return { state: { ...state, micOn: true }, effects: [] }
    case 'voice-yes':
      // Also a tap that unlocks speech and the microphone, if the first touch was this button.
      return { state: { ...state, step: 'sight', voice: true, micOn: true }, effects: ['unlock-speech', 'start-microphone'] }
    case 'voice-no':
      return {
        state: {
          ...state,
          step: 'blocks',
          voice: false,
          micOn: false,
          assistantMode: 'off',
          sightVision: null,
          describeScreen: false,
        },
        effects: [],
      }
    case 'sight':
      return action.sight === 'none'
        ? { state: { ...state, step: 'describe', assistantMode: 'blind', sightVision: 3 }, effects: [] }
        : { state: { ...state, step: 'blocks', assistantMode: 'low-vision', sightVision: 2, describeScreen: false }, effects: [] }
    case 'describe':
      return { state: { ...state, step: 'blocks', describeScreen: action.yes }, effects: [] }
    case 'toggle': {
      const on = state.blocks.includes(action.block)
      return {
        state: { ...state, blocks: on ? state.blocks.filter((b) => b !== action.block) : [...state.blocks, action.block] },
        effects: [],
      }
    }
    case 'back': {
      const step: Step =
        state.step === 'blocks'
          ? !state.voice
            ? 'voice'
            : state.assistantMode === 'blind'
              ? 'describe'
              : 'sight'
          : state.step === 'describe'
            ? 'sight'
            : 'voice'
      return { state: { ...state, step }, effects: [] }
    }
  }
}

/** The profile from the answers and the blocks. Hearing is never set here. */
export function profileFrom(state: FlowState): Profile {
  const needs: Partial<Record<NeedId, Intensity>> = {}
  const raise = (need: NeedId, level: Intensity) => {
    needs[need] = Math.max(needs[need] ?? 0, level) as Intensity
  }
  if (state.sightVision) raise('vision', state.sightVision)
  const blind = state.assistantMode === 'blind'
  for (const block of state.blocks) {
    if (block === 'easy-read') {
      raise('comprehension', 2)
      raise('memory', 2)
      raise('attention', 2)
    } else if (block === 'audio') raise('vision', blind ? 3 : 2)
    else if (block === 'visibility') raise('vision', 2)
    else if (block === 'interaction') raise('dexterity', 2)
  }
  return { needs }
}

/** Where the app opens after first launch. */
export function routeAfter(mode: AssistantMode): 'agent' | 'medicines' {
  return mode === 'blind' ? 'agent' : 'medicines'
}

/** What a screen says aloud: exactly its visible text, question then buttons. */
export function spokenText(step: Step, state: FlowState): string {
  if (step === 'voice') return `${QUESTIONS.voice} ${YES}. ${NO}.`
  if (step === 'sight') return `${QUESTIONS.sight} ${SIGHT_CHOICES.map((c) => `${c.label}.`).join(' ')}`
  if (step === 'describe') return `${QUESTIONS.describe} ${YES}. ${NO}.`
  const blocks = BLOCKS.map((b) => `${b.name}. ${b.text}${state.blocks.includes(b.id) ? ` ${b.on}` : ''}`)
  return `${BLOCKS_TITLE} ${blocks.join(' ')} ${CONTINUE}.`
}

/** The microphone is open while it is on and the app is not speaking (so it never hears itself). */
export function micWanted(state: FlowState, speaking: boolean): boolean {
  return state.micOn && !speaking
}

/** The question a spoken answer on this screen is matched against. */
export function questionFor(step: Step): string {
  return step === 'blocks' ? BLOCKS_TITLE : QUESTIONS[step]
}

/** The options a spoken answer can choose on each screen. */
export function optionsFor(step: Step): ChoiceOption[] {
  if (step === 'voice' || step === 'describe') {
    return [
      { id: 'yes', label: YES },
      { id: 'no', label: NO },
    ]
  }
  if (step === 'sight') return SIGHT_CHOICES.map(({ id, label }) => ({ id, label }))
  return [...BLOCKS.map(({ id, name }) => ({ id, label: name })), { id: 'continue', label: CONTINUE }]
}

/** What a chosen option does on this screen. Null for an id that is not one of its options. */
export function actionFor(step: Step, id: string): Action | 'continue' | null {
  if (!optionsFor(step).some((o) => o.id === id)) return null
  if (step === 'voice') return id === 'yes' ? { type: 'voice-yes' } : { type: 'voice-no' }
  if (step === 'describe') return { type: 'describe', yes: id === 'yes' }
  if (step === 'sight') return { type: 'sight', sight: id as Sight }
  return id === 'continue' ? 'continue' : { type: 'toggle', block: id as BlockId }
}

/**
 * What to do with an understood answer: apply its action, or, when nothing
 * matched (or the relay was unreachable), repeat the question once and then wait.
 */
export function decideAnswer(
  step: Step,
  result: { kind: 'chosen'; id: string } | { kind: 'no-match' | 'unavailable' },
  alreadyRepeated: boolean,
): { do: 'apply'; action: Action | 'continue' } | { do: 'repeat' } | { do: 'wait' } {
  const action = result.kind === 'chosen' ? actionFor(step, result.id) : null
  if (action) return { do: 'apply', action }
  return alreadyRepeated ? { do: 'wait' } : { do: 'repeat' }
}
