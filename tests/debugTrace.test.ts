import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_ENTRIES, createTrace, formatEntry, isDebugEnabled } from '../src/lib/debugTrace.ts'
import { createCallListenerWith, type Recognition, type Timers } from '../src/lib/callListener.ts'
import { chooseOption } from '../src/features/onboarding/chooseClient.ts'

/** A trace with a fake clock (10 ms per entry) and a captured console. */
function setup(enabled = true, max?: number) {
  let t = 0
  const logged: string[] = []
  const trace = createTrace({ enabled, now: () => (t += 10), log: (line) => logged.push(line), max })
  return { trace, logged }
}

test('switch off: nothing is recorded or logged', () => {
  const { trace, logged } = setup(false)
  trace.record('mic: start requested')
  trace.record('answer: step', 'voice')
  assert.equal(trace.entries().length, 0)
  assert.equal(trace.text(), '')
  assert.deepEqual(logged, [])
})

test('the switch: ?debug=1 or localStorage "clearmed-icf.debug" = "1"', () => {
  const storage = (value: string | null) => ({ getItem: () => value })
  assert.equal(isDebugEnabled('?debug=1', storage(null)), true)
  assert.equal(isDebugEnabled('?lang=el&debug=1', null), true)
  assert.equal(isDebugEnabled('', storage('1')), true)
  assert.equal(isDebugEnabled('', storage(null)), false)
  assert.equal(isDebugEnabled('?debug=0', storage('0')), false)
  assert.equal(isDebugEnabled('', { getItem: () => { throw new Error('blocked') } }), false)
})

test('switch on: entries keep time, event and detail, in order, and go to console.log with [debug]', () => {
  const { trace, logged } = setup()
  trace.record('mic: result', { text: 'ναι', isFinal: true })
  trace.record('heard: cleared', 'act voice-yes')
  trace.record('speech: end')
  assert.deepEqual(trace.entries(), [
    { t: 10, event: 'mic: result', detail: '{"text":"ναι","isFinal":true}' },
    { t: 20, event: 'heard: cleared', detail: 'act voice-yes' },
    { t: 30, event: 'speech: end', detail: '' },
  ])
  assert.equal(logged.length, 3)
  assert.ok(logged.every((line) => line.startsWith('[debug] ')))
})

test('recording never throws, even for details that cannot be turned into JSON', () => {
  const { trace } = setup()
  const loop: Record<string, unknown> = {}
  loop.self = loop
  assert.doesNotThrow(() => trace.record('odd', loop))
  const broken = createTrace({ enabled: true, log: () => { throw new Error('console gone') } })
  assert.doesNotThrow(() => broken.record('x'))
})

test('only the last 200 entries are kept', () => {
  const { trace } = setup()
  for (let i = 0; i < MAX_ENTRIES + 50; i++) trace.record('e', String(i))
  assert.equal(trace.entries().length, MAX_ENTRIES)
  assert.equal(trace.entries()[0].detail, '50')
  assert.equal(trace.entries().at(-1)!.detail, String(MAX_ENTRIES + 49))
})

test('the copy text has every entry, in order, one per line', () => {
  const { trace } = setup()
  for (const event of ['a', 'b', 'c', 'd']) trace.record(event, `detail ${event}`)
  const lines = trace.text().split('\n')
  assert.equal(lines.length, 4)
  assert.deepEqual(lines, trace.entries().map(formatEntry))
  assert.match(lines[0], /0\.01s {2}a {2}detail a$/)
})

// --- The real listener and answer code feed the trace -----------------------------

class FakeRecognition implements Recognition {
  static last: FakeRecognition
  lang = ''
  interimResults = false
  continuous = false
  maxAlternatives = 1
  onstart: (() => void) | null = null
  onresult: Recognition['onresult'] = null
  onerror: Recognition['onerror'] = null
  onend: (() => void) | null = null
  constructor() {
    FakeRecognition.last = this
  }
  start() {}
  stop() {}
  abort() {}
}

test('listener and answer events are recorded with their details, in order', async () => {
  const { trace } = setup()
  const pending: (() => void)[] = []
  const timers: Timers = { setTimeout: (fn) => pending.push(fn), clearTimeout: () => {} }
  const listener = createCallListenerWith(
    FakeRecognition,
    { onInterim() {}, onUtterance() {} },
    { timers, trace: trace.record },
  )
  listener.start()
  const r = FakeRecognition.last
  r.onstart?.()
  r.onresult?.({ results: [Object.assign([{ transcript: 'ναι' }], { isFinal: true })] })
  pending.at(-1)!() // silence timer fires
  r.onerror?.({ error: 'network' })
  r.onend?.()

  await chooseOption(
    { question: 'Q', options: [{ id: 'yes', label: 'Ναι, θέλω' }], transcript: 'ναι' },
    { fetch: async () => ({ ok: true, status: 200, json: async () => ({ option: 'yes' }) }), trace: trace.record },
  )

  const events = trace.entries().map((e) => e.event)
  assert.deepEqual(events, [
    'mic: listener created',
    'mic: start requested',
    'mic: recognition.start()',
    'mic: onstart',
    'mic: result',
    'mic: silence timer set',
    'mic: silence timer fired',
    'mic: flush',
    'mic: onerror',
    'mic: onend',
    'mic: flush',
    'mic: restart scheduled',
    'answer: sent to /api/choose',
    'answer: relay status',
    'answer: parsed option',
  ])
  const detail = (event: string) => trace.entries().find((e) => e.event === event)!.detail
  assert.equal(detail('mic: result'), '{"text":"ναι","isFinal":true}')
  assert.equal(detail('mic: flush'), 'sent "ναι"')
  assert.equal(detail('mic: onerror'), 'network')
  assert.equal(detail('mic: onend'), 'after error network')
  assert.equal(detail('mic: restart scheduled'), 'in 1000 ms')
  assert.equal(detail('answer: relay status'), '200')
  assert.equal(detail('answer: parsed option'), 'yes')
})
