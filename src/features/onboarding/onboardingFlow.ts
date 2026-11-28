// First launch, as data: the screens, what each answer sets, the four
// blocks and the profile they make, the options a spoken answer is matched
// against (by the model, see chooseClient.ts), and where the app goes afterwards. Pure module (explicit .ts imports) so
// node:test can run it; OnboardingScreen.tsx draws it and speaks it.
//
//   voice    "Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;"
//   sight    "Πόσο καλά βλέπετε;"           only after "Ναι, θέλω"
//            "Ναι, θέλω" + "Δεν βλέπω καθόλου" ends first launch at once: blind mode, screen
//            described, straight to the assistant (takesBlindShortcut)
//   describe "Θέλετε να σας περιγράφω…"      (kept for a blind state reached another way;
//            "Ναι, θέλω περιγραφή" there skips the blocks)
//   blocks   "Τι σας βοηθά;"                 settings rows (text size and four switches), then "Συνέχεια"

import type { ChoiceOption } from './chooseClient.ts'
import type { AssistantMode, TextSize } from '../settings/settingsStore'
import { TEXT_SIZES, TEXT_SIZE_ROW, type SwitchId } from '../settings/settingsList.ts'
import type { Intensity, NeedId, Profile } from '../../types'

export type Step = 'voice' | 'sight' | 'describe' | 'blocks'
export type BlockId = 'easy-read' | 'audio' | 'visibility' | 'interaction'
export type Sight = 'none' | 'little' | 'normal'

export const YES = 'Ναι, θέλω'
export const NO = 'Όχι'
export const CONTINUE = 'Συνέχεια'

export const QUESTIONS: Record<Exclude<Step, 'blocks'>, string> = {
  voice: 'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;',
  sight: 'Πόσο καλά βλέπετε;',
  describe: 'Θέλετε να σας περιγράφω τα κουμπιά και τα στοιχεία της οθόνης;',
}
export const BLOCKS_TITLE = 'Τι σας βοηθά;'

/** The describe question's answers (screen and speech use these same constants). */
export const DESCRIBE_YES = 'Ναι, θέλω περιγραφή'
export const DESCRIBE_NO = 'Όχι, θα είμαι μόνο ο βοηθός σας'
/** Shown under "Όχι" (and linked to it), and spoken after the question. */
export const DESCRIBE_NO_HINT = 'Θα σας βοηθώ με τα φάρμακά σας και με ό,τι ρωτήσετε. Δεν θα περιγράφω την οθόνη.'

/** Screen 1, as shown: small title, large greeting, the question, two buttons, a caption. */
export const VOICE_SCREEN = {
  title: 'Φωνητική βοήθεια',
  greeting: 'Γειά σας.',
  question: QUESTIONS.voice,
  caption: 'Μπορείτε να το ενεργοποιήσετε αργότερα από το Προφίλ.',
} as const

/** Screen 1's question about voice help, as spoken right after the greeting. */
export const VOICE_QUESTION_SPOKEN = `${QUESTIONS.voice} Πείτε «ναι» για να ενεργοποιηθεί η φωνή, ή «όχι» για να συνεχίσετε σιωπηλά.`
/**
 * Screen 1, as spoken on the first tap (never on load: iPhone and Chrome block
 * speech until a tap), one sentence at a time: the greeting, then the question.
 */
export const VOICE_SPOKEN = `${VOICE_SCREEN.greeting} ${VOICE_QUESTION_SPOKEN}`

export const SIGHT_CHOICES: readonly { id: Sight; label: string }[] = [
  { id: 'none', label: 'Δεν βλέπω καθόλου' },
  { id: 'little', label: 'Βλέπω λίγο' },
  { id: 'normal', label: 'Βλέπω κανονικά' },
]

export interface Block {
  id: BlockId
  name: string
  text: string
  /** Shown before the name; decoration only (aria-hidden). */
  emoji?: string
  /** A picture of the effect, beside the row. */
  image?: { src: string; alt: string; caption?: string }
  /** Read back after a toggle: "Η Ευκολία Χειρισμού είναι ενεργή." */
  on: string
  off: string
}

/**
 * The switches of "Τι σας βοηθά;", in screen order (after "Μέγεθος γραμμάτων").
 * Each is the same switch as in Ρυθμίσεις (BLOCK_SWITCH), so the two stay in sync.
 */
export const BLOCKS: readonly Block[] = [
  {
    id: 'visibility',
    name: 'Υψηλή αντίθεση',
    text: 'Πιο έντονα χρώματα και περιγράμματα.',
    // Pictures without a description: the row's name and hint already say what they show.
    image: { src: '/anitheshimage.jpg', alt: '' },
    on: 'Η Υψηλή αντίθεση είναι ενεργή.',
    off: 'Η Υψηλή αντίθεση είναι ανενεργή.',
  },
  {
    id: 'audio',
    name: 'Αναγνώστης οθόνης',
    text: 'Οι οδηγίες διαβάζονται φωναχτά.',
    emoji: '🔊',
    on: 'Ο Αναγνώστης οθόνης είναι ενεργός.',
    off: 'Ο Αναγνώστης οθόνης είναι ανενεργός.',
  },
  {
    id: 'interaction',
    name: 'Ευκολία χειρισμού',
    text: 'Μεγαλύτερα κουμπιά και περισσότερος χώρος ανάμεσά τους.',
    emoji: '👆',
    on: 'Η Ευκολία χειρισμού είναι ενεργή.',
    off: 'Η Ευκολία χειρισμού είναι ανενεργή.',
  },
  {
    id: 'easy-read',
    name: 'Απλοποιημένο κείμενο',
    text: 'Πιο απλές λέξεις και μικρότερες προτάσεις.',
    image: { src: '/aplopoihshimage.jpg', alt: '' },
    on: 'Το Απλοποιημένο κείμενο είναι ενεργό.',
    off: 'Το Απλοποιημένο κείμενο είναι ανενεργό.',
  },
]

/** The Ρυθμίσεις switch each row writes: one switch, two screens. */
export const BLOCK_SWITCH: Record<BlockId, SwitchId> = {
  visibility: 'highContrast',
  audio: 'screenReader',
  interaction: 'easyInteraction',
  'easy-read': 'easyRead',
}

/** "Μέγεθος γραμμάτων", the first row: three options, each drawn at its own size. */
export const TEXT_SIZE_LABEL = TEXT_SIZE_ROW.label
export const TEXT_SIZE_OPTIONS = TEXT_SIZES
const sizeOptionId = (size: TextSize) => `size-${size}`

export interface FlowState {
  step: Step
  /** Answered "Ναι, θέλω": the assistant is on and the next screens are read aloud. */
  voice: boolean
  /** The microphone is on: from when the question has been read until "Όχι". */
  micOn: boolean
  assistantMode: AssistantMode
  /** Vision level from the sight question (null if not asked). */
  sightVision: Intensity | null
  describeScreen: boolean
  blocks: BlockId[]
  /** "Μέγεθος γραμμάτων" chosen on the blocks screen (null: not chosen; the profile suggests one). */
  textSize: TextSize | null
}

/** Side effects an answer asks for; the screen performs them. */
/** 'finish': first launch is complete (skipping the blocks): save and open the assistant. */
export type Effect = 'unlock-speech' | 'start-microphone' | 'finish'

export const INITIAL: FlowState = {
  step: 'voice',
  voice: false,
  micOn: false,
  assistantMode: 'off',
  sightVision: null,
  describeScreen: false,
  blocks: [],
  textSize: null,
}

export type Action =
  | { type: 'mic-on' }
  | { type: 'voice-yes' }
  | { type: 'voice-no' }
  | { type: 'sight'; sight: Sight }
  | { type: 'describe'; yes: boolean }
  | { type: 'toggle'; block: BlockId }
  | { type: 'text-size'; size: TextSize }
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
      // "Ναι" + "Δεν βλέπω καθόλου": blind mode with the screen described, and first launch ends
      // here. The describe and blocks questions are never shown (nor in the back history).
      if (takesBlindShortcut(state, action.sight)) {
        return {
          state: { ...state, assistantMode: 'blind', sightVision: 3, describeScreen: true, blocks: [] },
          effects: ['finish'],
        }
      }
      return action.sight === 'none'
        ? { state: { ...state, step: 'describe', assistantMode: 'blind', sightVision: 3 }, effects: [] }
        : { state: { ...state, step: 'blocks', assistantMode: 'low-vision', sightVision: 2, describeScreen: false }, effects: [] }
    case 'describe': {
      const answered = { ...state, describeScreen: action.yes }
      // Blind and wants the screen described: no blocks question. The blocks keep their
      // defaults (none chosen), and first launch finishes here; the step never becomes "blocks".
      if (skipsBlocks(answered)) return { state: { ...answered, blocks: [] }, effects: ['finish'] }
      return { state: { ...answered, step: 'blocks' }, effects: [] }
    }
    case 'toggle': {
      const on = state.blocks.includes(action.block)
      return {
        state: { ...state, blocks: on ? state.blocks.filter((b) => b !== action.block) : [...state.blocks, action.block] },
        effects: [],
      }
    }
    case 'text-size':
      return { state: { ...state, textSize: action.size }, effects: [] }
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

/**
 * The blind shortcut: the voice answer was "Ναι" and the sight answer "Δεν
 * βλέπω καθόλου". The assistant opens in blind mode with the screen described,
 * and every remaining question is skipped (their answers would not matter).
 * Every other combination keeps the normal flow.
 */
export function takesBlindShortcut(state: FlowState, sight: Sight): boolean {
  return state.voice && sight === 'none'
}

/**
 * The one rule for skipping "Τι σας βοηθά;": the sight answer was "Δεν βλέπω
 * καθόλου" (blind mode) and the describe answer "Ναι, θέλω περιγραφή".
 * Every other combination asks the blocks question.
 */
export function skipsBlocks(state: FlowState): boolean {
  return state.assistantMode === 'blind' && state.describeScreen
}

/** The profile from the answers and the blocks. Hearing is never set here. */
export function profileFrom(state: FlowState): Profile {
  const needs: Partial<Record<NeedId, Intensity>> = {}
  const raise = (need: NeedId, level: Intensity) => {
    needs[need] = Math.max(needs[need] ?? 0, level) as Intensity
  }
  if (state.sightVision) raise('vision', state.sightVision)
  const blind = state.assistantMode === 'blind'
  const shown = visibleBlocks(state).map((b) => b.id)
  for (const block of state.blocks.filter((b) => shown.includes(b))) {
    if (block === 'easy-read') {
      raise('comprehension', 2)
      raise('memory', 2)
      raise('attention', 2)
    } else if (block === 'audio') raise('vision', blind ? 3 : 2)
    else if (block === 'interaction') raise('dexterity', 2)
    // 'visibility' only turns high contrast on (the settings switch), not a bigger text size.
  }
  return { needs }
}

/** Whether "Μέγεθος γραμμάτων" is shown: not for users who answered "Δεν βλέπω καθόλου" (text keeps the base size). */
export function showsTextSize(state: FlowState): boolean {
  return state.assistantMode !== 'blind'
}

/** Blocks that help only by sight: left out for users who answered "Δεν βλέπω καθόλου". */
const VISUAL_ONLY: readonly BlockId[] = ['visibility']

/** The blocks shown (and read) on the blocks screen for this user. */
export function visibleBlocks(state: FlowState): readonly Block[] {
  return state.assistantMode === 'blind' ? BLOCKS.filter((b) => !VISUAL_ONLY.includes(b.id)) : BLOCKS
}

export function onboardingHighContrast(state: FlowState): boolean {
  return state.assistantMode !== 'blind' && state.blocks.includes('visibility')
}

/** Where the app opens after first launch. */
export function routeAfter(mode: AssistantMode): 'agent' | 'medicines' {
  return mode === 'blind' ? 'agent' : 'medicines'
}

/** What a screen says aloud: screen 1 its greeting and how to answer; the others their question and buttons. */
export function spokenText(step: Step, state: FlowState): string {
  if (step === 'voice') return VOICE_SPOKEN
  if (step === 'sight') return `${QUESTIONS.sight} ${SIGHT_CHOICES.map((c) => `${c.label}.`).join(' ')}`
  if (step === 'describe') return `${QUESTIONS.describe} ${DESCRIBE_YES}. ${DESCRIBE_NO}. ${DESCRIBE_NO_HINT}`
  const blocks = visibleBlocks(state).map((b) => `${b.name}. ${b.text}${state.blocks.includes(b.id) ? ` ${b.on}` : ''}`)
  const size = showsTextSize(state) ? [`${TEXT_SIZE_LABEL}: ${TEXT_SIZE_OPTIONS.map((o) => o.label).join(', ')}.`] : []
  return `${BLOCKS_TITLE} ${[...size, ...blocks].join(' ')} ${CONTINUE}.`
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
export function optionsFor(step: Step, state: FlowState = INITIAL): ChoiceOption[] {
  if (step === 'voice') {
    return [
      { id: 'yes', label: YES },
      { id: 'no', label: NO },
    ]
  }
  if (step === 'describe') {
    return [
      { id: 'yes', label: DESCRIBE_YES },
      { id: 'no', label: DESCRIBE_NO },
    ]
  }
  if (step === 'sight') return SIGHT_CHOICES.map(({ id, label }) => ({ id, label }))
  const sizes = showsTextSize(state)
    ? TEXT_SIZE_OPTIONS.map((o) => ({ id: sizeOptionId(o.id), label: `${TEXT_SIZE_LABEL} ${o.label}` }))
    : []
  return [...visibleBlocks(state).map(({ id, name }) => ({ id, label: name })), ...sizes, { id: 'continue', label: CONTINUE }]
}

/** What a chosen option does on this screen. Null for an id that is not one of its options. */
export function actionFor(step: Step, id: string, state: FlowState = INITIAL): Action | 'continue' | null {
  if (!optionsFor(step, state).some((o) => o.id === id)) return null
  if (step === 'voice') return id === 'yes' ? { type: 'voice-yes' } : { type: 'voice-no' }
  if (step === 'describe') return { type: 'describe', yes: id === 'yes' }
  if (step === 'sight') return { type: 'sight', sight: id as Sight }
  if (id === 'continue') return 'continue'
  const size = TEXT_SIZE_OPTIONS.find((o) => sizeOptionId(o.id) === id)
  if (size) return { type: 'text-size', size: size.id }
  return { type: 'toggle', block: id as BlockId }
}

/** Said when the model could not make out the answer (or could not be reached). */
export const UNCLEAR = 'Δεν κατάλαβα την απάντησή σας.'

export const MAX_CONTEXT_CHARS = 300

/** A short description of the screen for the model (at most 300 characters): what it offers and what each option does. */
export function contextFor(step: Step, state: FlowState): string {
  const text =
    step === 'voice'
      ? `Πρώτη οθόνη: ο χρήστης επιλέγει αν θέλει φωνητική βοήθεια, δηλαδή η εφαρμογή να τον ακούει και να του μιλά. Επιλογές: ${YES} / ${NO}.`
      : step === 'sight'
        ? `Ο χρήστης λέει πόσο καλά βλέπει. ${SIGHT_CHOICES[0].label}: ο βοηθός ανοίγει σε όλη την οθόνη. ${SIGHT_CHOICES[1].label} ή ${SIGHT_CHOICES[2].label}: ένα κουμπί «Βοηθός» μένει πάνω από την εφαρμογή.`
        : step === 'describe'
          ? `Ο χρήστης δεν βλέπει. Επιλέγει αν ο βοηθός θα του περιγράφει την οθόνη. ${DESCRIBE_YES}. ${DESCRIBE_NO}: ${DESCRIBE_NO_HINT}`
          : `Ο χρήστης ενεργοποιεί όσα τον βοηθούν και λέει «${CONTINUE}».${showsTextSize(state) ? ` ${TEXT_SIZE_LABEL}: κανονικό, μεγάλο ή τεράστιο.` : ''} ${visibleBlocks(state)
              .map((b) => `${b.name}: ${b.text}`)
              .join(' ')}`
  return text.slice(0, MAX_CONTEXT_CHARS)
}

/**
 * What to do with what the user said: apply a chosen option; or say the
 * model's reply (a question about the screen) or, when nothing was made out,
 * the one-sentence "not understood" — and then ask the screen's question again.
 * The step never changes on a reply.
 */
export function decideAnswer(
  step: Step,
  result: { kind: 'chosen'; id: string } | { kind: 'answer'; text: string } | { kind: 'no-match' | 'unavailable' },
  state: FlowState = INITIAL,
): { do: 'apply'; action: Action | 'continue' } | { do: 'say'; text: string } {
  const action = result.kind === 'chosen' ? actionFor(step, result.id, state) : null
  if (action) return { do: 'apply', action }
  if (result.kind === 'answer' && result.text.trim()) return { do: 'say', text: result.text.trim() }
  return { do: 'say', text: UNCLEAR }
}

/** A reply, then the screen's question and buttons again. */
export function replyThenQuestion(text: string, step: Step, state: FlowState): string {
  return `${text} ${spokenText(step, state)}`
}
