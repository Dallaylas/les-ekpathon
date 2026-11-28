import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chooseOption, fallbackChoice, type ChoiceOption } from '../src/features/onboarding/chooseClient.ts'
import {
  DESCRIBE_NO,
  DESCRIBE_NO_HINT,
  DESCRIBE_YES,
  INITIAL,
  QUESTIONS,
  SIGHT_CHOICES,
  next,
  optionsFor,
  profileFrom,
  questionFor,
  routeAfter,
  skipsBlocks,
  spokenText,
  type Action,
  type FlowState,
} from '../src/features/onboarding/onboardingFlow.ts'

function run(...actions: Action[]) {
  let state: FlowState = INITIAL
  const steps: string[] = [state.step]
  const effects: string[] = []
  for (const action of actions) {
    const result = next(state, action)
    state = result.state
    if (steps.at(-1) !== state.step) steps.push(state.step)
    effects.push(...result.effects)
  }
  return { state, steps, effects }
}

test('the sight question and its answers have the new wording, and speech says exactly that', () => {
  assert.equal(QUESTIONS.sight, 'Πόσο καλά βλέπετε;')
  assert.deepEqual(SIGHT_CHOICES.map((c) => [c.id, c.label]), [
    ['none', 'Δεν βλέπω καθόλου'],
    ['little', 'Βλέπω λίγο'],
    ['normal', 'Βλέπω κανονικά'],
  ])
  assert.equal(spokenText('sight', INITIAL), 'Πόσο καλά βλέπετε; Δεν βλέπω καθόλου. Βλέπω λίγο. Βλέπω κανονικά.')
})

test('the describe question: new answers, the explanation under "Όχι", and speech says it all', () => {
  assert.equal(QUESTIONS.describe, 'Θέλετε να σας περιγράφω τα κουμπιά και τα στοιχεία της οθόνης;')
  assert.equal(DESCRIBE_YES, 'Ναι, θέλω περιγραφή')
  assert.equal(DESCRIBE_NO, 'Όχι, θα είμαι μόνο ο βοηθός σας')
  assert.equal(DESCRIBE_NO_HINT, 'Θα σας βοηθώ με τα φάρμακά σας και με ό,τι ρωτήσετε. Δεν θα περιγράφω την οθόνη.')
  assert.equal(
    spokenText('describe', INITIAL),
    `${QUESTIONS.describe} ${DESCRIBE_YES}. ${DESCRIBE_NO}. ${DESCRIBE_NO_HINT}`,
  )
  assert.deepEqual(optionsFor('describe').map((o) => o.label), [DESCRIBE_YES, DESCRIBE_NO])
})

test('the "Όχι" explanation is shown under its button and linked to it (aria-describedby)', () => {
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.match(screen, /hint: DESCRIBE_NO_HINT/)
  assert.match(screen, /aria-describedby=\{hintId\}/)
  assert.match(screen, /id=\{hintId\}/)
  // Spoken and shown text come from the same constants.
  assert.match(screen, /label: DESCRIBE_YES/)
  assert.match(screen, /label: DESCRIBE_NO,/)
})

test('nothing still says the old wording', () => {
  const flow = readFileSync('src/features/onboarding/onboardingFlow.ts', 'utf8')
  assert.ok(!flow.includes('Βλέπετε καθόλου'))
  assert.ok(!/label: '(Καθόλου|Λίγο|Κανονικά)'/.test(flow))
})

test('offline: each new phrase maps to its option, and the old words still work', () => {
  const sight = optionsFor('sight')
  const describe = optionsFor('describe')
  const cases: [ChoiceOption[], string, string][] = [
    [sight, 'Δεν βλέπω καθόλου', 'none'],
    [sight, 'δεν βλεπω καθολου', 'none'],
    [sight, 'Βλέπω λίγο', 'little'],
    [sight, 'ΒΛΕΠΩ ΚΑΝΟΝΙΚΑ', 'normal'],
    [sight, 'καθόλου', 'none'],
    [sight, 'λίγο', 'little'],
    [sight, 'κανονικά', 'normal'],
    [describe, 'Ναι, θέλω περιγραφή', 'yes'],
    [describe, 'ναι', 'yes'],
    [describe, 'θέλω', 'yes'],
    [describe, 'Όχι, θα είμαι μόνο ο βοηθός σας', 'no'],
    [describe, 'μόνο ο βοηθός', 'no'],
    [describe, 'όχι', 'no'],
  ]
  for (const [options, said, id] of cases) assert.equal(fallbackChoice(said, options), id, said)
  assert.equal(fallbackChoice('ναι', sight), null, 'not an answer on this screen')
})

test('the model gets exactly the labels shown on screen', async () => {
  const sent: { options: ChoiceOption[] }[] = []
  const fetch = async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return { ok: true, status: 200, json: async () => ({ option: 'little', answer: null }) }
  }
  const result = await chooseOption({ question: questionFor('sight'), options: optionsFor('sight'), transcript: 'βλέπω λίγο' }, { fetch })
  assert.deepEqual(result, { kind: 'chosen', id: 'little', via: 'model' })
  assert.deepEqual(sent[0].options.map((o) => o.label), SIGHT_CHOICES.map((c) => c.label))
  await chooseOption({ question: questionFor('describe'), options: optionsFor('describe'), transcript: 'ναι' }, { fetch })
  assert.deepEqual(sent[1].options.map((o) => o.label), [DESCRIBE_YES, DESCRIBE_NO])
})

test('skip: "Δεν βλέπω καθόλου" + "Ναι, θέλω περιγραφή" goes to the assistant and never shows the blocks step', () => {
  const { state, steps, effects } = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: true })
  assert.ok(skipsBlocks(state))
  assert.ok(effects.includes('finish'))
  assert.ok(!steps.includes('blocks'), `steps shown: ${steps.join(' → ')}`)
  assert.equal(state.assistantMode, 'blind')
  assert.equal(state.describeScreen, true)
  assert.equal(routeAfter(state.assistantMode), 'agent')
  // Default block answers: none chosen; the profile is complete and valid.
  assert.deepEqual(state.blocks, [])
  assert.deepEqual(profileFrom(state), { needs: { vision: 3 } })
  // Not in the back history either: back from here goes to the sight question, not to the blocks.
  assert.equal(next(state, { type: 'back' }).state.step, 'sight')
})

test('every other combination still asks the blocks question', () => {
  const combos: Action[][] = [
    [{ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: false }],
    [{ type: 'voice-yes' }, { type: 'sight', sight: 'little' }],
    [{ type: 'voice-yes' }, { type: 'sight', sight: 'normal' }],
    [{ type: 'voice-no' }],
  ]
  for (const actions of combos) {
    const { state, effects } = run(...actions)
    assert.equal(state.step, 'blocks', JSON.stringify(actions))
    assert.ok(!effects.includes('finish'))
    assert.equal(skipsBlocks(state), false)
  }
  // "low + yes" cannot happen (the describe question is only asked after "none"), but the rule says no anyway.
  assert.equal(skipsBlocks({ ...INITIAL, assistantMode: 'low-vision', describeScreen: true }), false)
})
