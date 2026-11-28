import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installFirstTouch, isUnlockOff, prepareForMicrophone, type SpeakHandlers } from '../src/features/onboarding/firstTouch.ts'
import { createCallListenerWith, onceListener, type Recognition } from '../src/lib/callListener.ts'

// --- A fake speechSynthesis --------------------------------------------------------
function fakeSynth() {
  const calls: string[] = []
  return {
    calls,
    speaking: false,
    pending: false,
    speak: () => calls.push('speak'),
    cancel: () => calls.push('cancel'),
    resume: () => calls.push('resume'),
    getVoices: () => [],
    addEventListener: () => {},
  }
}

test('speaker.unlock() speaks nothing: no utterance is created, only resume()', async () => {
  const synth = fakeSynth()
  let utterances = 0
  const g = globalThis as Record<string, unknown>
  g.window = { speechSynthesis: synth, location: { search: '' }, localStorage: { getItem: () => null } }
  g.SpeechSynthesisUtterance = class {
    constructor() {
      utterances++
    }
  }
  try {
    const { speaker } = await import('../src/lib/speech.ts')
    speaker.unlock()
    assert.equal(utterances, 0)
    assert.deepEqual(synth.calls, ['resume'])
  } finally {
    delete g.window
    delete g.SpeechSynthesisUtterance
  }
})

// --- First touch → question → microphone ------------------------------------------------
function setupTouch({ speech = true } = {}) {
  const target = new EventTarget()
  const synth = fakeSynth()
  const order: string[] = []
  let handlers: SpeakHandlers | null = null
  installFirstTouch({
    target,
    isOnButton: () => false,
    unlock: () => order.push('unlock'),
    speakQuestion: (h) => {
      order.push('speak question')
      handlers = h
    },
    speech,
    // What the screen does: idle check, then start.
    startMicrophone: () => {
      prepareForMicrophone(synth)
      order.push(`mic start (synth ${synth.speaking || synth.pending ? 'busy' : 'idle'})`)
    },
    onBlocked: () => order.push('blocked'),
  })
  return { target, synth, order, speech: () => handlers! }
}

test('the microphone starts only after the question ends, and only with speech idle', () => {
  const { target, synth, order, speech } = setupTouch()
  target.dispatchEvent(new Event('pointerdown'))
  synth.speaking = true
  speech().onStart()
  assert.ok(!order.some((s) => s.startsWith('mic start')), 'not while the question is spoken')
  synth.speaking = false
  speech().onEnd()
  assert.deepEqual(order, ['unlock', 'speak question', 'mic start (synth idle)'])
  assert.deepEqual(synth.calls, [], 'already idle: nothing cancelled')
})

test('anything still speaking or pending is cancelled once before the microphone starts', () => {
  const pendingSynth = fakeSynth()
  pendingSynth.pending = true
  assert.equal(prepareForMicrophone(pendingSynth), true)
  assert.deepEqual(pendingSynth.calls, ['cancel'])

  const speakingSynth = fakeSynth()
  speakingSynth.speaking = true
  prepareForMicrophone(speakingSynth)
  assert.deepEqual(speakingSynth.calls, ['cancel'])

  const idle = fakeSynth()
  assert.equal(prepareForMicrophone(idle), false)
  assert.deepEqual(idle.calls, [])
  assert.equal(prepareForMicrophone(null), false, 'no synthesizer: nothing to do')
})

test('?unlock=off: the first touch speaks nothing and opens the microphone at once', () => {
  assert.equal(isUnlockOff('?unlock=off'), true)
  assert.equal(isUnlockOff('?debug=1&unlock=off'), true)
  assert.equal(isUnlockOff('?unlock=on'), false)
  assert.equal(isUnlockOff(''), false)

  const { target, order } = setupTouch({ speech: false })
  target.dispatchEvent(new Event('pointerdown'))
  assert.deepEqual(order, ['unlock', 'mic start (synth idle)'])
  target.dispatchEvent(new Event('pointerdown'))
  assert.equal(order.length, 2, 'once only')
})

// --- One listener ----------------------------------------------------------------
class FakeRecognition implements Recognition {
  lang = ''
  interimResults = false
  continuous = false
  maxAlternatives = 1
  onstart = null
  onresult = null
  onerror = null
  onend = null
  start() {}
  stop() {}
  abort() {}
}

test('the listener is created once: the same id on every render', () => {
  const created: number[] = []
  const get = onceListener(() => {
    const listener = createCallListenerWith(FakeRecognition, { onInterim() {}, onUtterance() {} })
    created.push(listener.id)
    return listener
  })
  const first = get()!.id
  for (let render = 0; render < 5; render++) assert.equal(get()!.id, first)
  assert.deepEqual(created, [first])

  const other = createCallListenerWith(FakeRecognition, { onInterim() {}, onUtterance() {} })
  assert.notEqual(other.id, first, 'ids are unique')
})

test('stopping the recognition is traced with a stack and the screen state', () => {
  const entries: { event: string; detail: unknown }[] = []
  const listener = createCallListenerWith(
    FakeRecognition,
    { onInterim() {}, onUtterance() {} },
    {
      timers: { setTimeout: () => 0, clearTimeout: () => {} },
      trace: (event, detail) => entries.push({ event, detail }),
      traceContext: () => ({ micOpen: false, step: 'voice' }),
    },
  )
  assert.match(String(entries[0].detail), /^id \d+$/)
  listener.start()
  listener.stop()
  const stopped = entries.find((e) => e.event === 'mic: listener.stop()')!.detail as { context: unknown; stack: string }
  assert.deepEqual(stopped.context, { micOpen: false, step: 'voice' })
  assert.equal(typeof stopped.stack, 'string')
  assert.ok(entries.some((e) => e.event === 'mic: recognition.abort()'))
})
