import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AFTER_SETUP, chooseOption, fallbackChoice, type ChoiceOption } from '../src/features/onboarding/chooseClient.ts'
import { EMERGENCY_REPLY } from '../src/features/agent/safety.ts'
import { installFirstTouch, type SpeakHandlers } from '../src/features/onboarding/firstTouch.ts'
import {
  INITIAL,
  NO,
  UNCLEAR,
  YES,
  actionFor,
  decideAnswer,
  next,
  optionsFor,
  questionFor,
  replyThenQuestion,
  spokenText,
  type Step,
} from '../src/features/onboarding/onboardingFlow.ts'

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
    { id: 'yes', label: YES },
    { id: 'no', label: NO },
  ])
  // At most 200 characters of transcript.
  await ask('voice', 'α'.repeat(500), fetch)
  assert.equal(sent.at(-1)!.body.transcript.length, 200)
})

test('relay down: only the screens’ own words still work (old and new labels)', async () => {
  assert.deepEqual(await ask('voice', 'ναι', relayDown), { kind: 'chosen', id: 'yes', via: 'fallback' })
  assert.deepEqual(await ask('describe', 'Όχι!', relay500), { kind: 'chosen', id: 'no', via: 'fallback' })
  assert.deepEqual(await ask('blocks', 'Συνέχεια', relayDown), { kind: 'chosen', id: 'continue', via: 'fallback' })
  assert.deepEqual(await ask('voice', 'θέλω', relayDown), { kind: 'chosen', id: 'yes', via: 'fallback' })
  assert.deepEqual(await ask('voice', 'μάλλον', relayDown), { kind: 'unavailable' })
  assert.deepEqual(await ask('sight', 'ναι', relayDown), { kind: 'unavailable' }, 'no "yes" option on this screen')
  assert.equal(fallbackChoice('ίσως αύριο', optionsFor('voice')), null, 'other words are not guessed')
})

test('a model answer outside the options, null, or bad JSON is ignored (no-match)', async () => {
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => 'delete_all')), { kind: 'no-match' })
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => null)), { kind: 'no-match' })
  assert.deepEqual(await ask('voice', 'ναι', modelFetch(() => 'none')), { kind: 'no-match' }, "another screen's id")
  const badJson = async () => ({ ok: true, status: 200, json: async () => JSON.parse('not json') })
  // Not JSON counts as unreachable; then only the exact fallback word works.
  assert.deepEqual(await ask('voice', 'μάλλον', badJson), { kind: 'unavailable' })
})

test('a question gets an answer and no option; the step stays; the question is repeated after the answer', async () => {
  const reply = 'Με το «Ναι, θέλω» η εφαρμογή σας μιλά και σας ακούει.'
  const fetch = async () => ({ ok: true, status: 200, json: async () => ({ option: null, answer: reply }) })
  const result = await ask('voice', 'τι κάνει το ναι;', fetch)
  assert.deepEqual(result, { kind: 'answer', text: reply, via: 'model' })

  const decision = decideAnswer('voice', result, INITIAL)
  assert.deepEqual(decision, { do: 'say', text: reply }, 'no action, so the step does not change')
  assert.equal(replyThenQuestion(reply, 'voice', INITIAL), `${reply} ${spokenText('voice', INITIAL)}`)
})

test('a choice gets the option and no answer', async () => {
  const fetch = async () => ({ ok: true, status: 200, json: async () => ({ option: 'yes', answer: null }) })
  const result = await ask('voice', 'ναι θέλω', fetch)
  assert.deepEqual(result, { kind: 'chosen', id: 'yes', via: 'model' })
  assert.deepEqual(decideAnswer('voice', result, INITIAL), { do: 'apply', action: { type: 'voice-yes' } })
})

test('a medicine question gets the "after setup" sentence, with no model call; an emergency gets the 112 reply', async () => {
  let calls = 0
  const fetch = async () => {
    calls++
    return { ok: true, status: 200, json: async () => ({ option: null, answer: 'Πάρτε δύο.' }) }
  }
  assert.deepEqual(await ask('voice', 'Πόσα χάπια να πάρω;', fetch), { kind: 'answer', text: AFTER_SETUP, via: 'local' })
  assert.deepEqual(await ask('blocks', 'δεν αναπνέω', fetch), { kind: 'answer', text: EMERGENCY_REPLY, via: 'local' })
  assert.equal(calls, 0)
})

test('unclear speech or no relay: one "not understood" sentence, then the question again (no waiting)', async () => {
  assert.deepEqual(decideAnswer('voice', { kind: 'no-match' }, INITIAL), { do: 'say', text: UNCLEAR })
  assert.deepEqual(decideAnswer('voice', { kind: 'unavailable' }, INITIAL), { do: 'say', text: UNCLEAR })
  assert.deepEqual(decideAnswer('sight', { kind: 'chosen', id: 'yes' }, INITIAL), { do: 'say', text: UNCLEAR }, "another screen's id")
  // Every time, not only once.
  assert.deepEqual(decideAnswer('voice', { kind: 'no-match' }, INITIAL), { do: 'say', text: UNCLEAR })
  // With "Καθόλου", the hidden contrast block cannot be chosen by voice either.
  const blind = next(next(next(INITIAL, { type: 'voice-yes' }).state, { type: 'sight', sight: 'none' }).state, {
    type: 'describe',
    yes: false,
  }).state
  assert.deepEqual(decideAnswer('blocks', { kind: 'chosen', id: 'visibility' }, blind), { do: 'say', text: UNCLEAR })
  assert.equal(actionFor('blocks', 'visibility', blind), null)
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
