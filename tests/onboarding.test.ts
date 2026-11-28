import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BLOCKS,
  BLOCKS_TITLE,
  INITIAL,
  QUESTIONS,
  VOICE_SPOKEN,
  actionFor,
  contextFor,
  micWanted,
  optionsFor,
  onboardingHighContrast,
  visibleBlocks,
  next,
  profileFrom,
  routeAfter,
  spokenText,
  type Action,
  type FlowState,
} from '../src/features/onboarding/onboardingFlow.ts'

/** Runs answers from the start; returns the final state and every effect asked for. */
function run(...actions: Action[]) {
  let state: FlowState = INITIAL
  const effects: string[] = []
  for (const action of actions) {
    const result = next(state, action)
    state = result.state
    effects.push(...result.effects)
  }
  return { state, effects }
}

/** A blind user on the blocks screen. The flow itself no longer gets here ("Ναι" + "Δεν βλέπω καθόλου" finishes at once). */
const BLIND_BLOCKS: FlowState = { ...INITIAL, step: 'blocks', voice: true, micOn: true, assistantMode: 'blind', sightVision: 3 }

test('"Όχι": assistant off, sight skipped, never the microphone', () => {
  const { state, effects } = run({ type: 'voice-no' })
  assert.equal(state.assistantMode, 'off')
  assert.equal(state.step, 'blocks')
  assert.equal(state.voice, false)
  assert.deepEqual(effects, [])
  assert.equal(profileFrom(state).needs.vision, undefined)
})

test('"Ναι, θέλω" is the tap that unlocks speech and starts the microphone, then asks about sight', () => {
  const { state, effects } = run({ type: 'voice-yes' })
  assert.equal(state.step, 'sight')
  assert.deepEqual(effects, ['unlock-speech', 'start-microphone'])
})

test('"Ναι, θέλω" + "Δεν βλέπω καθόλου": blind, vision 3, screen described, and first launch ends', () => {
  const { state, effects } = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' })
  assert.equal(state.assistantMode, 'blind')
  assert.equal(state.describeScreen, true)
  assert.equal(state.step, 'sight', 'never the describe or blocks step')
  assert.deepEqual(effects.at(-1), 'finish')
  assert.equal(profileFrom(state).needs.vision, 3)
  assert.equal(routeAfter(state.assistantMode), 'agent')

  // The describe question still works for a blind state reached another way.
  const describing: FlowState = { ...INITIAL, step: 'describe', voice: true, assistantMode: 'blind', sightVision: 3 }
  assert.deepEqual(next(describing, { type: 'describe', yes: true }).effects, ['finish'])
  assert.equal(next(describing, { type: 'describe', yes: false }).state.step, 'blocks')
})

test('"Λίγο" and "Κανονικά": low-vision, vision 2, no screen-description question', () => {
  for (const sight of ['little', 'normal'] as const) {
    const { state } = run({ type: 'voice-yes' }, { type: 'sight', sight })
    assert.equal(state.assistantMode, 'low-vision', sight)
    assert.equal(state.step, 'blocks', sight)
    assert.equal(state.describeScreen, false)
    assert.equal(profileFrom(state).needs.vision, 2)
  }
})

test('each block sets its needs; hearing is never set', () => {
  const only = (block: (typeof BLOCKS)[number]['id'], ...before: Action[]) =>
    profileFrom(run(...before, { type: 'toggle', block }).state).needs
  assert.deepEqual(only('easy-read', { type: 'voice-no' }), { comprehension: 2, memory: 2, attention: 2 })
  assert.deepEqual(only('audio', { type: 'voice-no' }), { vision: 2 })
  assert.deepEqual(profileFrom(next(BLIND_BLOCKS, { type: 'toggle', block: 'audio' }).state).needs, { vision: 3 })
  // "Υψηλή αντίθεση" now only turns high contrast on (a settings switch), not a bigger text size.
  assert.deepEqual(only('visibility', { type: 'voice-no' }), {})
  assert.deepEqual(only('interaction', { type: 'voice-no' }), { dexterity: 2 })

  const all = run({ type: 'voice-no' }, ...BLOCKS.map((b) => ({ type: 'toggle' as const, block: b.id }))).state
  assert.equal(profileFrom(all).needs.hearing, undefined)
  // Tapping again turns a block off.
  const offAgain = run({ type: 'voice-no' }, { type: 'toggle', block: 'interaction' }, { type: 'toggle', block: 'interaction' })
  assert.deepEqual(profileFrom(offAgain.state).needs, {})
})

test('routing after "Συνέχεια": blind → #agent, low-vision and off → home', () => {
  assert.equal(routeAfter('blind'), 'agent')
  assert.equal(routeAfter('low-vision'), 'medicines')
  assert.equal(routeAfter('off'), 'medicines')
})

test('back goes to the screen before, skipping screens that were not shown', () => {
  assert.equal(run({ type: 'voice-no' }, { type: 'back' }).state.step, 'voice')
  assert.equal(run({ type: 'voice-yes' }, { type: 'sight', sight: 'little' }, { type: 'back' }).state.step, 'sight')
  assert.equal(next(BLIND_BLOCKS, { type: 'back' }).state.step, 'describe')
})

test('spoken text is the visible text: question, then the buttons', () => {
  assert.equal(spokenText('voice', INITIAL), VOICE_SPOKEN)
  assert.equal(spokenText('sight', INITIAL), `${QUESTIONS.sight} Δεν βλέπω καθόλου. Βλέπω λίγο. Βλέπω κανονικά.`)
  const blocks = spokenText('blocks', INITIAL)
  assert.ok(blocks.startsWith(BLOCKS_TITLE))
  for (const block of BLOCKS) assert.ok(blocks.includes(`${block.name}. ${block.text}`))
  assert.ok(blocks.endsWith('Συνέχεια.'))
})

test('options per screen, and what a chosen id does', () => {
  assert.deepEqual(optionsFor('voice').map((o) => o.id), ['yes', 'no'])
  assert.deepEqual(optionsFor('sight').map((o) => o.id), ['none', 'little', 'normal'])
  assert.deepEqual(optionsFor('describe').map((o) => o.id), ['yes', 'no'])
  assert.deepEqual(optionsFor('blocks').map((o) => o.id), [
    'visibility', 'audio', 'interaction', 'easy-read', 'size-normal', 'size-large', 'size-gigantic', 'continue',
  ])
  assert.equal(optionsFor('blocks').at(-1)?.label, 'Συνέχεια')

  assert.deepEqual(actionFor('voice', 'yes'), { type: 'voice-yes' })
  assert.deepEqual(actionFor('sight', 'normal'), { type: 'sight', sight: 'normal' })
  assert.deepEqual(actionFor('describe', 'no'), { type: 'describe', yes: false })
  assert.deepEqual(actionFor('blocks', 'interaction'), { type: 'toggle', block: 'interaction' })
  assert.equal(actionFor('blocks', 'continue'), 'continue')
  assert.deepEqual(actionFor('blocks', 'size-gigantic'), { type: 'text-size', size: 'gigantic' })
  // Ids from another screen, or made up, do nothing.
  assert.equal(actionFor('voice', 'none'), null)
  assert.equal(actionFor('sight', 'delete_all'), null)
  assert.equal(BLOCKS.find((b) => b.id === 'interaction')?.on, 'Η Ευκολία χειρισμού είναι ενεργή.')
})

test('the microphone is on through every voice screen, off after "no", and closed while the app speaks', () => {
  const touched = run({ type: 'mic-on' })
  assert.equal(touched.state.micOn, true)
  assert.equal(micWanted(touched.state, false), true)
  assert.equal(micWanted(touched.state, true), false, 'never while speaking')

  let state = touched.state
  for (const action of [
    { type: 'voice-yes' },
    { type: 'sight', sight: 'little' },
    { type: 'toggle', block: 'audio' },
  ] as Action[]) {
    state = next(state, action).state
    assert.equal(state.micOn, true, `${action.type} keeps the microphone on`)
  }
  assert.equal(state.step, 'blocks')

  assert.equal(run({ type: 'mic-on' }, { type: 'voice-no' }).state.micOn, false)
})

const blindState = () => BLIND_BLOCKS

test('"Καθόλου": the contrast block is left out, and the blocks screen reads only the shown blocks', () => {
  const state = blindState()
  assert.deepEqual(
    visibleBlocks(state).map((b) => b.name),
    ['Αναγνώστης οθόνης', 'Ευκολία χειρισμού', 'Απλοποιημένο κείμενο'],
  )
  const spoken = spokenText('blocks', state)
  assert.ok(!spoken.includes('Υψηλή αντίθεση'))
  assert.ok(!spoken.includes('έντονα χρώματα'))
  assert.ok(!spoken.includes('Μέγεθος γραμμάτων'), 'no text size row for blind users')
  for (const name of ['Απλοποιημένο κείμενο', 'Αναγνώστης οθόνης', 'Ευκολία χειρισμού']) assert.ok(spoken.includes(name))
  assert.deepEqual(optionsFor('blocks', state).map((o) => o.id), ['audio', 'interaction', 'easy-read', 'continue'])
  assert.ok(!contextFor('blocks', state).includes('Υψηλή αντίθεση'))
})

test('"Κανονικά" (and "Λίγο", and no voice help): all four blocks, as before', () => {
  for (const state of [
    run({ type: 'voice-yes' }, { type: 'sight', sight: 'normal' }).state,
    run({ type: 'voice-yes' }, { type: 'sight', sight: 'little' }).state,
    run({ type: 'voice-no' }).state,
  ]) {
    assert.equal(visibleBlocks(state).length, 4)
    assert.ok(spokenText('blocks', state).includes('Υψηλή αντίθεση'))
    assert.ok(spokenText('blocks', state).includes('Μέγεθος γραμμάτων: Κανονικό, Μεγάλο, Τεράστιο.'))
  }
})

test('high contrast follows the visible first-launch selection as it is toggled', () => {
  const selected = run({ type: 'voice-no' }, { type: 'toggle', block: 'visibility' }).state
  assert.equal(onboardingHighContrast(INITIAL), false)
  assert.equal(onboardingHighContrast(selected), true)
  assert.equal(onboardingHighContrast(next(selected, { type: 'toggle', block: 'visibility' }).state), false)
})

test('a contrast block chosen before switching to "Καθόλου" does not count', () => {
  const state = run(
    { type: 'voice-yes' },
    { type: 'sight', sight: 'normal' },
    { type: 'toggle', block: 'visibility' },
    { type: 'back' },
    { type: 'sight', sight: 'none' },
  ).state
  assert.deepEqual(profileFrom(state).needs, { vision: 3 })
  assert.equal(onboardingHighContrast(state), false)
})

test('every screen description fits in 300 characters', () => {
  for (const state of [INITIAL, blindState(), run({ type: 'voice-no' }).state]) {
    for (const step of ['voice', 'sight', 'describe', 'blocks'] as const) {
      const context = contextFor(step, state)
      assert.ok(context.length > 0 && context.length <= 300, `${step}: ${context.length}`)
    }
  }
})
