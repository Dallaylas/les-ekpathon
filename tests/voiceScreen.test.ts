import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseOption } from '../src/features/onboarding/chooseClient.ts'
import { installFirstTouch, type SpeakHandlers } from '../src/features/onboarding/firstTouch.ts'
import {
  INITIAL,
  NO,
  QUESTIONS,
  VOICE_SCREEN,
  VOICE_SPOKEN,
  YES,
  actionFor,
  next,
  optionsFor,
  spokenText,
} from '../src/features/onboarding/onboardingFlow.ts'

test('screen 1 shows exactly its content, with "Όχι" as the second button', () => {
  assert.deepEqual(VOICE_SCREEN, {
    title: 'Φωνητική βοήθεια',
    greeting: 'Γειά σας.',
    question: 'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;',
    caption: 'Μπορείτε να το ενεργοποιήσετε αργότερα από το Προφίλ.',
  })
  assert.equal(YES, 'Ναι, θέλω')
  assert.equal(NO, 'Όχι')
  assert.deepEqual(optionsFor('voice').map((o) => o.label), ['Ναι, θέλω', 'Όχι'])
  assert.equal(QUESTIONS.voice, VOICE_SCREEN.question)
})

test('the page-open speech is the spoken text, sentence by sentence, in order', () => {
  assert.equal(
    VOICE_SPOKEN,
    'Γειά σας. Θέλετε η εφαρμογή να σας ακούει και να σας μιλά; Πείτε «ναι» για να ενεργοποιηθεί η φωνή, ή «όχι» για να συνεχίσετε σιωπηλά.',
  )
  assert.equal(spokenText('voice', INITIAL), VOICE_SPOKEN)
  // The speaker reads one sentence at a time (a pause between them): greeting, question, how to answer.
  const sentences = VOICE_SPOKEN.split(/(?<=[.;!;])\s+/)
  assert.deepEqual(sentences, [
    'Γειά σας.',
    'Θέλετε η εφαρμογή να σας ακούει και να σας μιλά;',
    'Πείτε «ναι» για να ενεργοποιηθεί η φωνή, ή «όχι» για να συνεχίσετε σιωπηλά.',
  ])
})

// --- Reading on page open, or on the first touch if the browser blocks it ---------------

function setup() {
  const target = new EventTarget()
  const calls: string[] = []
  const readings: SpeakHandlers[] = []
  installFirstTouch({
    target,
    isOnButton: () => false,
    unlock: () => calls.push('unlock'),
    speakQuestion: (handlers) => {
      calls.push('speak')
      readings.push(handlers)
    },
    speakOnOpen: true,
    startMicrophone: () => calls.push('mic'),
    onBlocked: () => calls.push('hint'),
  })
  return { target, calls, readings }
}

test('the screen is read as soon as the page opens, and the microphone starts after it ends', () => {
  const { target, calls, readings } = setup()
  assert.deepEqual(calls, ['speak'], 'read on open, no touch needed')
  readings[0].onStart()
  target.dispatchEvent(new Event('pointerdown')) // a touch now does nothing more
  assert.deepEqual(calls, ['speak'])
  readings[0].onEnd()
  assert.deepEqual(calls, ['speak', 'mic'])
})

test('blocked on open: no error shown; the first touch reads the same text once', () => {
  const { target, calls, readings } = setup()
  readings[0].onBlocked()
  assert.deepEqual(calls, ['speak'], 'no hint for a block on open')
  target.dispatchEvent(new Event('pointerdown'))
  target.dispatchEvent(new Event('pointerdown')) // while that reading is starting: ignored
  assert.deepEqual(calls, ['speak', 'unlock', 'speak'])
  readings[1].onStart()
  readings[1].onEnd()
  target.dispatchEvent(new Event('keydown'))
  assert.deepEqual(calls, ['speak', 'unlock', 'speak', 'mic'])
  // A late event from the blocked page-open attempt changes nothing.
  readings[0].onEnd()
  assert.deepEqual(calls, ['speak', 'unlock', 'speak', 'mic'])
})

test('"Όχι" selects no, and the assistant stays off', async () => {
  assert.deepEqual(actionFor('voice', 'no'), { type: 'voice-no' })
  const { state, effects } = next(INITIAL, { type: 'voice-no' })
  assert.equal(state.assistantMode, 'off')
  assert.equal(state.micOn, false)
  assert.deepEqual(effects, [])

  const offline = async () => {
    throw new TypeError('Failed to fetch')
  }
  const said = (transcript: string, fetch: Parameters<typeof chooseOption>[1]['fetch']) =>
    chooseOption({ question: QUESTIONS.voice, options: optionsFor('voice'), transcript }, { fetch })
  assert.deepEqual(await said('Όχι', offline), { kind: 'chosen', id: 'no', via: 'fallback' })
  assert.deepEqual(await said('ναι', offline), { kind: 'chosen', id: 'yes', via: 'fallback' })

  // Through the model: "ναι" and "θέλω" choose yes, "όχι" chooses no.
  const model = async (_url: string, init: RequestInit) => {
    const { transcript } = JSON.parse(String(init.body))
    const option = /όχι/i.test(transcript) ? 'no' : /ναι|θέλω/i.test(transcript) ? 'yes' : null
    return { ok: true, status: 200, json: async () => ({ option, answer: null }) }
  }
  assert.deepEqual(await said('θέλω', model), { kind: 'chosen', id: 'yes', via: 'model' })
  assert.deepEqual(await said('όχι', model), { kind: 'chosen', id: 'no', via: 'model' })
})
