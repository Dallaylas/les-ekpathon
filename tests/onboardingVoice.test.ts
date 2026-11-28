import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseOption, fallbackChoice, type ChoiceOption } from '../src/features/onboarding/chooseClient.ts'
import { installFirstTouch, type SpeakHandlers } from '../src/features/onboarding/firstTouch.ts'
import { actionFor, decideAnswer, optionsFor, questionFor, type Step } from '../src/features/onboarding/onboardingFlow.ts'

// --- First touch -----------------------------------------------------------------

/** An event whose target is (or is inside) a button, or not. */
function touch(type: 'pointerdown' | 'keydown', onButton: boolean) {
  const event = new Event(type)
  Object.defineProperty(event, 'onButton', { value: onButton })
  return event
}

function setupTouch() {
  const target = new EventTarget()
  const calls: string[] = []
  let handlers: SpeakHandlers | null = null
  const remove = installFirstTouch({
    target,
    isOnButton: (event) => (event as Event & { onButton: boolean }).onButton,
    unlock: () => calls.push('unlock'),
    speakQuestion: (h) => {
      calls.push('speak')
      handlers = h
    },
    startMicrophone: () => calls.push('mic'),
    onBlocked: () => calls.push('blocked'),
  })
  return { target, calls, speech: () => handlers!, remove }
}

test('first touch anywhere (the header too) unlocks speech, reads the question, then starts the microphone once', () => {
  const { target, calls, speech } = setupTouch()
  target.dispatchEvent(touch('pointerdown', false)) // e.g. on the header
  assert.deepEqual(calls, ['unlock', 'speak'])
  target.dispatchEvent(touch('pointerdown', false)) // a second touch while waiting: nothing new
  assert.deepEqual(calls, ['unlock', 'speak'])
  speech().onStart()
  speech().onEnd()
  assert.deepEqual(calls, ['unlock', 'speak', 'mic'])
  target.dispatchEvent(touch('keydown', false)) // removed after speech started
  assert.deepEqual(calls, ['unlock', 'speak', 'mic'])
})

test('a touch on a button does its own action only: no question speech, then or later', () => {
  const { target, calls } = setupTouch()
  target.dispatchEvent(touch('pointerdown', true))
  target.dispatchEvent(touch('pointerdown', false))
  assert.deepEqual(calls, [])
})

test('blocked speech keeps the listener, so the next touch tries again', () => {
  const { target, calls, speech } = setupTouch()
  target.dispatchEvent(touch('pointerdown', false))
  speech().onBlocked()
  assert.deepEqual(calls, ['unlock', 'speak', 'blocked'])
  target.dispatchEvent(touch('pointerdown', false))
  assert.deepEqual(calls, ['unlock', 'speak', 'blocked', 'unlock', 'speak'])
})

// --- Understanding answers through the model (mocked fetch) ---------------------

type Sent = { url: string; body: { question: string; options: ChoiceOption[]; transcript: string } }

/** A fake /api/choose: the model answers with `pick(transcript, options)`. */
function modelFetch(pick: (transcript: string, options: ChoiceOption[]) => unknown, sent: Sent[] = []) {
  return async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    sent.push({ url, body })
    return { ok: true, status: 200, json: async () => ({ option: pick(body.transcript, body.options) }) }
  }
}
const relayDown = async () => {
  throw new TypeError('Failed to fetch')
}
const relay500 = async () => ({ ok: false, status: 502, json: async () => ({}) })

const ask = (step: Step, transcript: string, fetch: Parameters<typeof chooseOption>[1]['fetch']) =>
  chooseOption({ question: questionFor(step), options: optionsFor(step), transcript }, { fetch })

test('"Ναι" and "θέλω" on the voice screen choose yes through the model; only question, options and words are sent', async () => {
  const sent: Sent[] = []
  const fetch = modelFetch((said) => (/ναι|θέλω/i.test(said) ? 'yes' : null), sent)
  assert.deepEqual(await ask('voice', 'Ναι', fetch), { kind: 'chosen', id: 'yes', via: 'model' })
  assert.deepEqual(await ask('voice', 'θέλω', fetch), { kind: 'chosen', id: 'yes', via: 'model' })
  assert.equal(sent[0].url, '/api/choose')
  assert.deepEqual(Object.keys(sent[0].body).sort(), ['options', 'question', 'transcript'])
  assert.deepEqual(sent[0].body.options, [
    { id: 'yes', label: 'Ναι, θέλω' },
    { id: 'no', label: 'Όχι, τώρα όχι' },
  ])
  // At most 200 characters of transcript.
  await ask('voice', 'α'.repeat(500), fetch)
  assert.equal(sent.at(-1)!.body.transcript.length, 200)
})

test('relay down: only the exact words "ναι", "όχι", "συνέχεια" still work', async () => {
  assert.deepEqual(await ask('voice', 'ναι', relayDown), { kind: 'chosen', id: 'yes', via: 'fallback' })
  assert.deepEqual(await ask('describe', 'Όχι!', relay500), { kind: 'chosen', id: 'no', via: 'fallback' })
  assert.deepEqual(await ask('blocks', 'Συνέχεια', relayDown), { kind: 'chosen', id: 'continue', via: 'fallback' })
  assert.deepEqual(await ask('voice', 'θέλω', relayDown), { kind: 'unavailable' })
  assert.deepEqual(await ask('sight', 'ναι', relayDown), { kind: 'unavailable' }, 'no "yes" option on this screen')
  assert.equal(fallbackChoice('ναι βεβαίως', optionsFor('voice')), null, 'exact words only')
})

test('a model answer outside the options, null, or bad JSON is ignored (no-match)', async () => {
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => 'delete_all')), { kind: 'no-match' })
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => null)), { kind: 'no-match' })
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => 'none')), { kind: 'no-match' }, "another screen's id")
  const badJson = async () => ({ ok: true, status: 200, json: async () => JSON.parse('not json') })
  // Not JSON counts as unreachable; then only the exact fallback word works.
  assert.deepEqual(await ask('voice', 'μάλλον', badJson), { kind: 'unavailable' })
})

test('an answer outside the options is ignored, and the question is repeated once, then the app waits', async () => {
  const result = await ask('voice', 'ναι', modelFetch(() => 'delete_all'))
  assert.deepEqual(decideAnswer('voice', result, false), { do: 'repeat' })
  assert.deepEqual(decideAnswer('voice', result, true), { do: 'wait' })
  assert.deepEqual(decideAnswer('voice', { kind: 'unavailable' }, false), { do: 'repeat' })
  assert.deepEqual(decideAnswer('voice', { kind: 'chosen', id: 'yes' }, true), { do: 'apply', action: { type: 'voice-yes' } })
  // A chosen id that is not on this screen is treated as no match.
  assert.deepEqual(decideAnswer('sight', { kind: 'chosen', id: 'yes' }, false), { do: 'repeat' })
})

test('each screen maps a spoken answer to the right option (mocked model)', async () => {
  // A stand-in model that understands a few phrasings per option.
  const meaning: Record<string, string> = {
    'ναι θέλω πολύ': 'yes',
    'όχι ευχαριστώ': 'no',
    'δεν βλέπω τίποτα': 'none',
    'βλέπω λίγο': 'little',
    'βλέπω μια χαρά': 'normal',
    'πες μου τι έχει η οθόνη': 'yes',
    'τα μεγάλα κουμπιά': 'interaction',
    'να τα διαβάζεις δυνατά': 'audio',
    'πιο έντονα χρώματα': 'visibility',
    'πιο απλά λόγια': 'easy-read',
    'εντάξει πάμε παρακάτω': 'continue',
  }
  const fetch = modelFetch((said, options) => {
    const id = meaning[said]
    return options.some((o) => o.id === id) ? id : null
  })
  const expect: [Step, string, unknown][] = [
    ['voice', 'ναι θέλω πολύ', { type: 'voice-yes' }],
    ['voice', 'όχι ευχαριστώ', { type: 'voice-no' }],
    ['sight', 'δεν βλέπω τίποτα', { type: 'sight', sight: 'none' }],
    ['sight', 'βλέπω λίγο', { type: 'sight', sight: 'little' }],
    ['sight', 'βλέπω μια χαρά', { type: 'sight', sight: 'normal' }],
    ['describe', 'πες μου τι έχει η οθόνη', { type: 'describe', yes: true }],
    ['blocks', 'τα μεγάλα κουμπιά', { type: 'toggle', block: 'interaction' }],
    ['blocks', 'να τα διαβάζεις δυνατά', { type: 'toggle', block: 'audio' }],
    ['blocks', 'πιο έντονα χρώματα', { type: 'toggle', block: 'visibility' }],
    ['blocks', 'πιο απλά λόγια', { type: 'toggle', block: 'easy-read' }],
    ['blocks', 'εντάξει πάμε παρακάτω', 'continue'],
  ]
  for (const [step, said, action] of expect) {
    const result = await ask(step, said, fetch)
    assert.equal(result.kind, 'chosen', `${step}: ${said}`)
    assert.deepEqual(actionFor(step, (result as { id: string }).id), action, `${step}: ${said}`)
  }
})
