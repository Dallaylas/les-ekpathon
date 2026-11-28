import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MEDICINE_QUESTIONS } from '../src/data/placeholders.ts'
import {
  FIRST_QUESTION,
  NOTHING_SAVED,
  NOT_SKIPPABLE,
  QUESTION_TEXT,
  SAVE_QUESTION,
  addCommand,
  answerAddFlow,
  answerCancel,
  cancelQuestion,
  commandAddFlow,
  currentQuestion,
  startAddFlow,
  type AddFlowState,
} from '../src/features/agent/addFlow.ts'

// Adding a medicine by voice: "επόμενο" skips a step, "πίσω" goes back, "ακύρωσε" cancels after a yes.

const EMPTY = { slots: [] as string[], dose: '', meal: null as string | null, duration: '', unit: 'days' }
const start = () => startAddFlow({ name: 'CONCERTA 18 mg', regimen: EMPTY, given: [], duplicate: false, questions: MEDICINE_QUESTIONS })
const field = (state: AddFlowState) => currentQuestion(state)?.field

test('skip words, accent-insensitive; back and cancel words', () => {
  for (const said of ['επόμενο', 'Επομενο', 'ΕΠΌΜΕΝΟ', 'επόμενη ερώτηση', 'παράλειψε', 'παραλειψε', 'Παράλειψέ το', 'προσπέρασε', 'πάμε παρακάτω', 'επόμενο, παρακαλώ']) {
    assert.equal(addCommand(said), 'skip', said)
  }
  for (const said of ['πίσω', 'Πισω', 'προηγούμενη ερώτηση', 'γύρνα πίσω']) assert.equal(addCommand(said), 'back', said)
  for (const said of ['ακύρωσε', 'Ακυρωσε', 'ακύρωση', 'ακύρωσε την προσθήκη']) assert.equal(addCommand(said), 'cancel', said)
  // Answers are not commands.
  for (const said of ['ένα δισκίο', 'το πρωί', 'μετά το φαγητό', 'για 30 μέρες', 'ναι', 'παίρνω το επόμενο πρωί ένα']) {
    assert.equal(addCommand(said), null, said)
  }
})

test('"επόμενο" skips schedule, dose and instructions: saved empty, and the next question is read', () => {
  let state = start().state
  assert.equal(field(state), 'slots')
  let step = commandAddFlow(state, 'skip')
  assert.equal(step.say, QUESTION_TEXT.dose, 'reads the next question')
  state = step.state
  assert.deepEqual(state.regimen.slots, [])

  step = commandAddFlow(state, 'skip') // dose
  assert.equal(step.state.regimen.dose, '')
  assert.equal(step.say, QUESTION_TEXT.meal)
  state = commandAddFlow(commandAddFlow(step.state, 'skip').state, 'skip').state // meal, duration
  assert.equal(state.regimen.meal, null)
  assert.equal(state.regimen.duration, '')

  // On to the instructions question: skipped, saved with no answer.
  while (field(state) !== 'q:instructions') state = commandAddFlow(state, 'skip').state
  state = answerAddFlow({ ...state }, 'Με ένα ποτήρι νερό').state // answer it…
  state = commandAddFlow(state, 'back').state // …go back to it…
  assert.equal(field(state), 'q:instructions')
  state = commandAddFlow(state, 'skip').state // …and skip it: the answer is dropped
  assert.equal(state.answers.instructions, undefined)
  assert.equal(field(state), 'q:reminders')
})

test('the save still needs a spoken yes; "επόμενο" never skips it', () => {
  let state = start().state
  while (field(state) !== 'confirm') state = commandAddFlow(state, 'skip').state
  const skip = commandAddFlow(state, 'skip')
  assert.equal(skip.save, undefined, 'nothing saved')
  assert.equal(field(skip.state), 'confirm')
  assert.ok(skip.say.startsWith(NOT_SKIPPABLE))
  assert.ok(skip.say.endsWith(SAVE_QUESTION))
  const yes = answerAddFlow(skip.state, 'yes')
  assert.equal(yes.finished, 'saved')
  assert.deepEqual(yes.save?.regimen, EMPTY, 'all skipped steps saved empty')
})

test('"πίσω" goes back one step at a time; at the first question it says so', () => {
  let state = start().state
  const first = commandAddFlow(state, 'back')
  assert.equal(first.say, `${FIRST_QUESTION} ${QUESTION_TEXT.slots}`)
  state = answerAddFlow(state, ['morning']).state
  state = answerAddFlow(state, '1 δισκίο').state
  assert.equal(field(state), 'meal')
  const back = commandAddFlow(state, 'back')
  assert.equal(field(back.state), 'dose')
  assert.equal(back.say, QUESTION_TEXT.dose)
  assert.equal(field(commandAddFlow(back.state, 'back').state), 'slots')
})

test('"ακύρωσε" asks first: yes cancels with nothing saved, no goes back to the question', () => {
  const state = answerAddFlow(start().state, ['morning']).state
  const asked = commandAddFlow(state, 'cancel')
  assert.equal(asked.say, cancelQuestion('CONCERTA 18 mg'))
  assert.equal(asked.state.stage, 'cancelling')
  assert.equal(asked.finished, undefined, 'not cancelled yet')

  const no = answerCancel(asked.state, 'όχι')
  assert.equal(no.finished, undefined)
  assert.equal(no.say, QUESTION_TEXT.dose, 'back to the question it was on')
  assert.equal(field(no.state), 'dose')

  const unclear = answerCancel(asked.state, 'τι;')
  assert.equal(unclear.say, cancelQuestion('CONCERTA 18 mg'), 'asks again')
  assert.equal(unclear.state.stage, 'cancelling')

  const yes = answerCancel(asked.state, 'ναι')
  assert.equal(yes.finished, 'cancelled')
  assert.equal(yes.say, NOTHING_SAVED)
  assert.equal(yes.save, undefined)
})

test('the assistant page and the bubble both use the commands before the model', () => {
  const hook = readFileSync('src/features/agent/useAssistantCall.ts', 'utf8')
  assert.match(hook, /const command = current\.flow\.stage === 'cancelling' \? null : addCommand\(text\)/)
  assert.match(hook, /if \(current\.flow\.stage === 'cancelling'\) step = answerCancel\(current\.flow, text\)/)
  assert.match(hook, /else if \(command\) step = commandAddFlow\(current\.flow, command\)/)
  // The add flow is checked before screen commands, so "πίσω" there means the previous question.
  assert.ok(hook.indexOf('void answerAdd(question)') < hook.indexOf('handleScreenCommand(question)'))
})
