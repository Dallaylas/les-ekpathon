// First launch, as data: the screens, what each answer sets, the four
// blocks and the profile they make, spoken commands on the blocks screen,
// and where the app goes afterwards. Pure module (explicit .ts imports) so
// node:test can run it; OnboardingScreen.tsx draws it and speaks it.
//
//   voice    "Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;"
//   sight    "Βλέπετε καθόλου;"             only after "Ναι, θέλω"
//   describe "Θέλετε να σας περιγράφω…"      only after "Καθόλου"
//   blocks   "Τι σας βοηθά;"                 the four blocks, then "Συνέχεια"

import { normalizeForCheck } from '../agent/safety.ts'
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
  /** Words that toggle it when spoken (normalized: lowercase, no accents, final σ as σ). */
  keywords: string[]
}

export const BLOCKS: readonly Block[] = [
  {
    id: 'easy-read',
    name: 'Κείμενο σε Απλή Μορφή',
    text: 'Πιο απλές λέξεις και μικρότερες προτάσεις.',
    on: 'Το Κείμενο σε Απλή Μορφή είναι ενεργό.',
    off: 'Το Κείμενο σε Απλή Μορφή είναι ανενεργό.',
    keywords: ['απλη μορφη', 'απλο κειμενο', 'κειμενο σε απλη'],
  },
  {
    id: 'audio',
    name: 'Αναγνώστης Οθόνης',
    text: 'Οι οδηγίες διαβάζονται φωναχτά.',
    on: 'Ο Αναγνώστης Οθόνης είναι ενεργός.',
    off: 'Ο Αναγνώστης Οθόνης είναι ανενεργός.',
    keywords: ['αναγνωστησ'],
  },
  {
    id: 'visibility',
    name: 'Υψηλή Αντίθεση',
    text: 'Μεγαλύτερα γράμματα και πιο έντονα χρώματα.',
    on: 'Η Υψηλή Αντίθεση είναι ενεργή.',
    off: 'Η Υψηλή Αντίθεση είναι ανενεργή.',
    keywords: ['αντιθεση'],
  },
  {
    id: 'interaction',
    name: 'Ευκολία Χειρισμού',
    text: 'Μεγαλύτερα κουμπιά και λιγότερα βήματα.',
    on: 'Η Ευκολία Χειρισμού είναι ενεργή.',
    off: 'Η Ευκολία Χειρισμού είναι ανενεργή.',
    keywords: ['ευκολια', 'χειρισμου'],
  },
]

export interface FlowState {
  step: Step
  /** Answered "Ναι, θέλω": speech and the microphone are on from that tap. */
  voice: boolean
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
  assistantMode: 'off',
  sightVision: null,
  describeScreen: false,
  blocks: [],
}

export type Action =
  | { type: 'voice-yes' }
  | { type: 'voice-no' }
  | { type: 'sight'; sight: Sight }
  | { type: 'describe'; yes: boolean }
  | { type: 'toggle'; block: BlockId }
  | { type: 'back' }

export function next(state: FlowState, action: Action): { state: FlowState; effects: Effect[] } {
  switch (action.type) {
    case 'voice-yes':
      // The tap that unlocks speech and the microphone for everything after it.
      return { state: { ...state, step: 'sight', voice: true }, effects: ['unlock-speech', 'start-microphone'] }
    case 'voice-no':
      return {
        state: { ...state, step: 'blocks', voice: false, assistantMode: 'off', sightVision: null, describeScreen: false },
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

/** A spoken command on the blocks screen: "συνέχεια", or a block name. */
export function matchCommand(heard: string): { type: 'continue' } | { type: 'toggle'; block: BlockId } | null {
  const text = normalizeForCheck(heard)
  if (!text) return null
  const block = BLOCKS.find((b) => b.keywords.some((k) => text.includes(k)))
  if (block) return { type: 'toggle', block: block.id }
  if (/(^| )συνεχεια( |$)/.test(text)) return { type: 'continue' }
  return null
}
