import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BLOCKS,
  BLOCKS_TITLE,
  INITIAL,
  QUESTIONS,
  matchCommand,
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

test('"Όχι, τώρα όχι": assistant off, sight skipped, never the microphone', () => {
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

test('"Καθόλου": blind, vision 3, and the screen-description question', () => {
  const asked = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' })
  assert.equal(asked.state.assistantMode, 'blind')
  assert.equal(asked.state.step, 'describe')
  assert.equal(profileFrom(asked.state).needs.vision, 3)

  const yes = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: true })
  assert.equal(yes.state.describeScreen, true)
  assert.equal(yes.state.step, 'blocks')
  const no = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: false })
  assert.equal(no.state.describeScreen, false)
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
  assert.deepEqual(only('audio', { type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: false }), {
    vision: 3,
  })
  assert.deepEqual(only('visibility', { type: 'voice-no' }), { vision: 2 })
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
  assert.equal(
    run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: true }, { type: 'back' }).state.step,
    'describe',
  )
})

test('spoken text is the visible text: question, then the buttons', () => {
  assert.equal(spokenText('voice', INITIAL), `${QUESTIONS.voice} Ναι, θέλω. Όχι, τώρα όχι.`)
  assert.equal(spokenText('sight', INITIAL), `${QUESTIONS.sight} Καθόλου. Λίγο. Κανονικά.`)
  const blocks = spokenText('blocks', INITIAL)
  assert.ok(blocks.startsWith(BLOCKS_TITLE))
  for (const block of BLOCKS) assert.ok(blocks.includes(`${block.name}. ${block.text}`))
  assert.ok(blocks.endsWith('Συνέχεια.'))
})

test('spoken commands on the blocks screen', () => {
  assert.deepEqual(matchCommand('Συνέχεια'), { type: 'continue' })
  assert.deepEqual(matchCommand('ευκολία χειρισμού'), { type: 'toggle', block: 'interaction' })
  assert.deepEqual(matchCommand('Υψηλή αντίθεση παρακαλώ'), { type: 'toggle', block: 'visibility' })
  assert.deepEqual(matchCommand('αναγνώστης οθόνης'), { type: 'toggle', block: 'audio' })
  assert.deepEqual(matchCommand('κείμενο σε απλή μορφή'), { type: 'toggle', block: 'easy-read' })
  assert.equal(matchCommand('τι ώρα είναι'), null)
  assert.equal(BLOCKS.find((b) => b.id === 'interaction')?.on, 'Η Ευκολία Χειρισμού είναι ενεργή.')
})
