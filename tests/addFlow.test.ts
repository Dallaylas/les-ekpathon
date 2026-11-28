import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MEDICINE_QUESTIONS } from '../src/data/placeholders.ts'
import {
  NOTHING_SAVED,
  QUESTION_TEXT,
  SAVE_QUESTION,
  SKIP,
  answerAddFlow,
  currentQuestion,
  startAddFlow,
  type AddFlowState,
} from '../src/features/agent/addFlow.ts'
import { interpretField, offlineValue } from '../src/features/agent/fieldClient.ts'
import handler, { parseValue, validateField } from '../api/field.js'

const EMPTY = { slots: [] as string[], dose: '', meal: null as string | null, duration: '', unit: 'days' }
const start = (opts: { duplicate?: boolean; given?: ('slots' | 'dose' | 'meal' | 'duration' | 'unit')[]; regimen?: typeof EMPTY } = {}) =>
  startAddFlow({
    name: 'CONCERTA 18 mg',
    regimen: opts.regimen ?? EMPTY,
    given: opts.given ?? [],
    duplicate: opts.duplicate ?? false,
    questions: MEDICINE_QUESTIONS,
  })

/** A fake store: counts saves. */
function fakeStore() {
  const saved: { regimen: unknown; answers: unknown }[] = []
  return { saved, save: (entry: { regimen: unknown; answers: unknown }) => saved.push(entry) }
}

/** Runs answers through the flow the way the screen does: save only when the step says so. */
function run(state: AddFlowState, values: unknown[], store = fakeStore()) {
  const said: string[] = []
  for (const value of values) {
    const step = answerAddFlow(state, value)
    if (step.save) store.save(step.save)
    said.push(step.say)
    state = step.state
  }
  return { state, said, store }
}

const FULL_ANSWERS = [
  ['morning', 'evening'], // times
  '1 δισκίο', // dose, as said
  'after', // meal
  { count: '30', unit: 'days' }, // duration
  'για τη συγκέντρωση', // reason
  SKIP, // prescriber: skipped
  'με ένα ποτήρι νερό', // instructions
  'yes', // reminders
]

test('a plain "add" asks times, dose, meal, duration and each form question, in order, then reads back', () => {
  const first = start()
  const asked = [first.say]
  let state = first.state
  for (const value of FULL_ANSWERS) {
    const step = answerAddFlow(state, value)
    asked.push(step.say)
    state = step.state
  }
  assert.equal(asked[0], QUESTION_TEXT.slots)
  assert.equal(asked[1], QUESTION_TEXT.dose)
  assert.equal(asked[2], QUESTION_TEXT.meal)
  assert.equal(asked[3], QUESTION_TEXT.duration)
  const labels = MEDICINE_QUESTIONS.map((q) => q.label)
  assert.deepEqual(MEDICINE_QUESTIONS.map((q) => q.id), ['reason', 'prescriber', 'instructions', 'reminders'])
  for (let i = 0; i < labels.length; i++) assert.ok(asked[4 + i].startsWith(labels[i]), `question ${i}: ${asked[4 + i]}`)
  const readBack = asked.at(-1)!
  assert.ok(readBack.endsWith(SAVE_QUESTION))
  for (const part of ['CONCERTA 18 mg', '1 δισκίο', 'πρωί και βράδυ', 'μετά το φαγητό', 'για 30 ημέρες', 'με ένα ποτήρι νερό']) {
    assert.ok(readBack.includes(part), part)
  }
})

test('a yes saves exactly once; another yes afterwards saves nothing more', () => {
  const store = fakeStore()
  const { state, said } = run(start().state, [...FULL_ANSWERS, 'yes', 'yes'], store)
  assert.equal(store.saved.length, 1)
  assert.equal(state.stage, 'done')
  assert.equal(said.at(-2), 'Το CONCERTA 18 mg αποθηκεύτηκε στα φάρμακά σας.')
  assert.equal(said.at(-1), '')
})

test('the saved entry has the same regimen and answers the form would save', () => {
  const store = fakeStore()
  run(start().state, [...FULL_ANSWERS, 'yes'], store)
  assert.deepEqual(store.saved[0], {
    regimen: { slots: ['morning', 'evening'], dose: '1 δισκίο', meal: 'after', duration: '30', unit: 'days' },
    answers: { reason: 'για τη συγκέντρωση', instructions: 'με ένα ποτήρι νερό', reminders: 'yes' },
  })
})

test('a missing or unclear answer is asked again once, then the flow waits', () => {
  const first = start()
  const again = answerAddFlow(first.state, null)
  assert.equal(again.say, `Δεν το κατάλαβα. ${QUESTION_TEXT.slots}`)
  const waiting = answerAddFlow(again.state, ['dawn']) // not a time slot: still not valid
  assert.equal(waiting.say, '')
  assert.equal(waiting.state.stage, 'waiting')
  assert.equal(answerAddFlow(waiting.state, null).say, '', 'keeps waiting quietly')
  const moved = answerAddFlow(waiting.state, ['night'])
  assert.equal(moved.say, QUESTION_TEXT.dose)
  assert.deepEqual(moved.state.regimen.slots, ['night'])
  // Nothing is invented: a too-long dose is not cut, it is asked again.
  assert.equal(answerAddFlow(moved.state, 'α'.repeat(61)).say, `Δεν το κατάλαβα. ${QUESTION_TEXT.dose}`)
})

test('"όχι" at the read-back saves nothing', () => {
  const store = fakeStore()
  const { state, said } = run(start().state, [...FULL_ANSWERS, 'no'], store)
  assert.equal(store.saved.length, 0)
  assert.equal(state.stage, 'cancelled')
  assert.equal(said.at(-1), NOTHING_SAVED)
})

test('a package already saved: asked first; "stop" saves nothing, "add" goes on to one save only', () => {
  const dup = start({ duplicate: true })
  assert.match(dup.say, /είναι ήδη στα φάρμακά σας/)
  const stopped = run(dup.state, ['stop', 'yes'])
  assert.equal(stopped.store.saved.length, 0)
  assert.equal(stopped.said[0], NOTHING_SAVED)

  const added = run(dup.state, ['add', ...FULL_ANSWERS, 'yes', 'yes'])
  assert.equal(added.store.saved.length, 1)
})

test('details the user already gave are not asked again', () => {
  const first = start({ given: ['slots', 'dose'], regimen: { ...EMPTY, slots: ['morning'], dose: '1 δισκίο' } })
  assert.equal(first.say, QUESTION_TEXT.meal)
})

// --- Understanding the answers ------------------------------------------------------

test('dose and free text keep the user\'s own words, with no model call; "τίποτα" skips', async () => {
  let calls = 0
  const fetch = async () => {
    calls++
    return { ok: true, status: 200, json: async () => ({ value: 'changed' }) }
  }
  const dose = currentQuestion(answerAddFlow(start().state, ['morning']).state)!
  assert.equal(await interpretField(dose, '  ένα και μισό δισκίο ', { fetch }), 'ένα και μισό δισκίο')
  assert.deepEqual(await interpretField({ ...dose, field: 'q:instructions' }, 'Τίποτα', { fetch }), SKIP)
  assert.equal(calls, 0)
})

test('times, meal, duration and yes/no go to the model; the value is then checked by the flow', async () => {
  const sent: { kind: string; transcript: string }[] = []
  const fetch = async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    sent.push(body)
    const value = body.kind === 'multi' ? ['morning', 'evening'] : body.kind === 'duration' ? { count: '2', unit: 'weeks' } : 'yes'
    return { ok: true, status: 200, json: async () => ({ value }) }
  }
  const slots = currentQuestion(start().state)!
  assert.deepEqual(await interpretField(slots, 'το πρωί και το βράδυ', { fetch }), ['morning', 'evening'])
  assert.equal(sent[0].kind, 'multi')
  assert.deepEqual(Object.keys(sent[0]).sort(), ['kind', 'options', 'question', 'transcript'])
})

test('relay down: only the options\' own words are understood', () => {
  const slots = currentQuestion(start().state)!
  assert.deepEqual(offlineValue(slots, 'πρωί και βράδυ'), ['morning', 'evening'])
  assert.equal(offlineValue(slots, 'όταν ξυπνάω'), null)
  const duration = { ...slots, field: 'duration' as const, kind: 'duration' as const }
  assert.deepEqual(offlineValue(duration, 'για 10 μέρες'), { count: '10', unit: 'days' })
  const confirm = { ...slots, field: 'confirm' as const, kind: 'options' as const, options: [{ id: 'yes', label: 'Ναι' }, { id: 'no', label: 'Όχι' }] }
  assert.equal(offlineValue(confirm, 'Ναι'), 'yes')
  assert.equal(offlineValue(confirm, 'δεν ξέρω'), null)
})

test('the field relay validates the request and accepts only values of the right shape', async () => {
  const options = [{ id: 'morning', label: 'Πρωί' }, { id: 'evening', label: 'Βράδυ' }]
  assert.equal(validateField({ question: 'Πότε;', kind: 'multi', options, transcript: 'πρωί' }).ok, true)
  assert.equal(validateField({ question: 'Πότε;', kind: 'text', options, transcript: 'πρωί' }).ok, false)
  assert.equal(validateField({ question: 'Πότε;', kind: 'multi', options: [], transcript: 'πρωί' }).ok, false)

  assert.deepEqual(parseValue('{"value":["morning","morning"]}', 'multi', options), ['morning'])
  assert.equal(parseValue('{"value":["noon"]}', 'multi', options), null)
  assert.equal(parseValue('{"value":"evening"}', 'options', options), 'evening')
  const units = [{ id: 'days', label: 'Ημέρες' }]
  assert.deepEqual(parseValue('{"value":{"count":7,"unit":"days"}}', 'duration', units), { count: '7', unit: 'days' })
  assert.deepEqual(parseValue('{"value":{"ongoing":true}}', 'duration', units), { ongoing: true })
  assert.equal(parseValue('{"value":{"count":"0","unit":"days"}}', 'duration', units), null)
  assert.equal(parseValue('not json', 'options', options), null)

  const res = { statusCode: 0, status(c: number) { res.statusCode = c; return res }, json() { return res }, setHeader() {} }
  await handler({ method: 'POST', headers: { 'content-length': '99999' }, body: {} }, res)
  assert.equal(res.statusCode, 413)
})
