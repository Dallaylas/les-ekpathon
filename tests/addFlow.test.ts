import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MEDICINE_QUESTIONS } from '../src/data/placeholders.ts'
import {
  NOTHING_SAVED,
  QUESTION_TEXT,
  SAVE_QUESTION,
  ASKED_FIELDS,
  SKIP,
  answerAddFlow,
  currentQuestion,
  startAddFlow,
  type AddFlowState,
} from '../src/features/agent/addFlow.ts'
import { interpretField, offlineValue } from '../src/features/agent/fieldClient.ts'
import handler, { parseValue, validateField } from '../api/field.js'

const EMPTY = { slots: [] as string[], dose: '', meal: null as string | null, duration: '', unit: 'days' }
/** What the flow saves for every field it does not ask. */
const SKIPPED = { meal: null, duration: '', unit: '' }
const start = (opts: { duplicate?: boolean; given?: ('slots' | 'dose' | 'meal' | 'duration' | 'unit')[]; regimen?: typeof EMPTY } = {}) =>
  startAddFlow({
    name: 'CONCERTA 18 mg',
    regimen: opts.regimen ?? EMPTY,
    given: opts.given ?? [],
    duplicate: opts.duplicate ?? false,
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

const ANSWERS = [
  ['morning', 'evening'], // times
  '1 δισκίο', // dose, as said
]

test('after the medicine is chosen: the times, then the dose, then the read-back; nothing else is asked', () => {
  const first = start()
  const { said } = run(first.state, ANSWERS)
  const asked = [first.say, ...said]
  assert.equal(asked[0], QUESTION_TEXT.slots)
  assert.equal(asked[1], QUESTION_TEXT.dose)
  assert.equal(asked[2], `CONCERTA 18 mg: 1 δισκίο, πρωί και βράδυ. ${SAVE_QUESTION}`, 'the third is the read-back')
  assert.deepEqual(ASKED_FIELDS, ['slots', 'dose'])
  // Meal, duration and the form questions are never asked (their definitions are kept).
  for (const text of [QUESTION_TEXT.meal, QUESTION_TEXT.duration, ...MEDICINE_QUESTIONS.map((q) => q.label)]) {
    assert.ok(!asked.some((line) => line.includes(text)), text)
  }
  assert.deepEqual(MEDICINE_QUESTIONS.map((q) => q.id), ['reason', 'prescriber', 'instructions', 'reminders'])
})

test('the read-back says only the times and the dose: no skipped field', () => {
  const { said } = run(start().state, ANSWERS)
  const readBack = said.at(-1)!
  assert.equal(SAVE_QUESTION, 'Να το αποθηκεύσω;')
  for (const skipped of ['φαγητό', 'για ', 'ημέρ', 'Λόγος', 'Γιατρός', 'Οδηγίες', 'Υπενθυμίσεις']) {
    assert.ok(!readBack.includes(skipped), `${skipped} in "${readBack}"`)
  }
})

test('a yes saves exactly once; another yes afterwards saves nothing more', () => {
  const store = fakeStore()
  const { state, said } = run(start().state, [...ANSWERS, 'yes', 'yes'], store)
  assert.equal(store.saved.length, 1)
  assert.equal(state.stage, 'done')
  assert.equal(said.at(-2), 'Το CONCERTA 18 mg αποθηκεύτηκε στα φάρμακά σας.')
  assert.equal(said.at(-1), '')
})

test('the saved medicine: the times and dose given; meal, duration, unit and other answers empty; reminders off', () => {
  const store = fakeStore()
  run(start().state, [...ANSWERS, 'yes'], store)
  assert.deepEqual(store.saved[0], {
    regimen: { slots: ['morning', 'evening'], dose: '1 δισκίο', ...SKIPPED },
    answers: {},
  })
  const tools = readFileSync('src/features/agent/tools.ts', 'utf8')
  assert.match(tools, /regimen, answers, reminder: \{ on: false, times: \{\} \} \}\)/)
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
  const { state, said } = run(start().state, [...ANSWERS, 'no'], store)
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

  const added = run(dup.state, ['add', ...ANSWERS, 'yes', 'yes'])
  assert.equal(added.store.saved.length, 1)
})

test('times and dose in the first sentence: straight to the read-back', () => {
  const first = start({ given: ['slots', 'dose'], regimen: { ...EMPTY, slots: ['morning'], dose: '1 δισκίο' } })
  assert.equal(first.say, `CONCERTA 18 mg: 1 δισκίο, πρωί. ${SAVE_QUESTION}`)
  const store = fakeStore()
  run(first.state, ['yes'], store)
  assert.deepEqual(store.saved[0], { regimen: { slots: ['morning'], dose: '1 δισκίο', ...SKIPPED }, answers: {} })
})

test('a meal or duration said in the first answer is kept, never asked, and read back', () => {
  const first = start({ given: ['dose', 'meal'], regimen: { ...EMPTY, dose: '1 δισκίο', meal: 'after' } })
  assert.equal(first.say, QUESTION_TEXT.slots, 'only the missing times are asked')
  const { said, store } = run(first.state, [['morning'], 'yes'])
  assert.equal(said[0], `CONCERTA 18 mg: 1 δισκίο, πρωί, μετά το φαγητό. ${SAVE_QUESTION}`)
  assert.ok(!said.some((line) => line.includes(QUESTION_TEXT.meal)))
  assert.deepEqual(store.saved[0], { regimen: { slots: ['morning'], dose: '1 δισκίο', meal: 'after', duration: '', unit: '' }, answers: {} })

  // A duration said up front is kept; the meal, not said, is not asked because it is missing: saved as null.
  const lasting = start({ given: ['duration', 'unit'], regimen: { ...EMPTY, duration: '30', unit: 'days' } })
  const kept = run(lasting.state, [['evening'], 'μισό δισκίο', 'yes'])
  assert.ok(!kept.said.some((line) => line.includes(QUESTION_TEXT.duration) || line.includes(QUESTION_TEXT.meal)))
  assert.deepEqual(kept.store.saved[0], { regimen: { slots: ['evening'], dose: 'μισό δισκίο', meal: null, duration: '30', unit: 'days' }, answers: {} })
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

test('times and yes/no go to the model; the value is then checked by the flow', async () => {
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

test('the model is told the app asks only the times and the dose, and never to ask for the rest itself', async () => {
  const { SYSTEM_PROMPT, TOOLS } = await import('../api/agent.js')
  assert.match(SYSTEM_PROMPT, /"details_needed", the app itself now asks the user only for the times and the dose/)
  assert.match(SYSTEM_PROMPT, /never ask for anything else about the medicine \(such as food or how long to take it\)/)
  assert.ok(!/meal, duration and the other details/.test(SYSTEM_PROMPT))
  const add = TOOLS.find((t: { function: { name: string } }) => t.function.name === 'add_medicine')!.function
  assert.match(add.description, /asks only for the times and the dose/)
  assert.ok(!/asks for the rest/.test(add.description))
  const tools = readFileSync('src/features/agent/tools.ts', 'utf8')
  assert.match(tools, /asks the user only for the times and the dose/)
  // The flow's callers no longer pass the form questions.
  const hook = readFileSync('src/features/agent/useAssistantCall.ts', 'utf8')
  assert.ok(!/MEDICINE_QUESTIONS/.test(hook))
})
