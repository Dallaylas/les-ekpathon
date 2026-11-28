import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BLOCKED_REASONS,
  MAX_START_ATTEMPTS,
  START_TIMEOUT_MS,
  createCallListenerWith,
  type ListenerState,
  type Recognition,
  type Timers,
} from '../src/lib/callListener.ts'
import { PHASE_LABEL, callPhase, micWanted, syncListener } from '../src/features/agent/callState.ts'

// --- A manual clock -------------------------------------------------------------
function createClock() {
  let now = 0
  let nextId = 1
  const pending = new Map<number, { at: number; fn: () => void }>()
  const timers: Timers = {
    setTimeout: (fn, ms) => {
      const id = nextId++
      pending.set(id, { at: now + ms, fn })
      return id
    },
    clearTimeout: (id) => {
      pending.delete(id as number)
    },
  }
  /** Moves time forward, running every timer that falls due (also ones scheduled meanwhile). */
  function advance(ms: number) {
    const end = now + ms
    for (;;) {
      const due = [...pending.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!due) break
      pending.delete(due[0])
      now = due[1].at
      due[1].fn()
    }
    now = end
  }
  return { timers, advance }
}

// --- A fake SpeechRecognition ---------------------------------------------------
class FakeRecognition implements Recognition {
  static sessions: FakeRecognition[] = []
  lang = ''
  interimResults = false
  continuous = false
  maxAlternatives = 1
  onstart: (() => void) | null = null
  onresult: Recognition['onresult'] = null
  onerror: Recognition['onerror'] = null
  onend: (() => void) | null = null
  started = false
  aborted = false
  constructor() {
    FakeRecognition.sessions.push(this)
  }
  start() {
    this.started = true
  }
  stop() {
    this.onend?.()
  }
  abort() {
    this.aborted = true
  }
  // What the browser would do:
  fireStart() {
    this.onstart?.()
  }
  fireError(error: string) {
    this.onerror?.({ error })
  }
  fireEnd() {
    this.onend?.()
  }
}

function setup() {
  FakeRecognition.sessions = []
  const clock = createClock()
  const states: ListenerState[] = []
  const listener = createCallListenerWith(
    FakeRecognition,
    { onInterim() {}, onUtterance() {}, onStateChange: (state) => states.push(state) },
    { timers: clock.timers },
  )
  const last = () => FakeRecognition.sessions.at(-1)!
  return { listener, clock, states, last, sessions: () => FakeRecognition.sessions.length }
}

/** The label the screen would show for this listener (call on, not muted, idle otherwise). */
const label = (listener: ListenerState) =>
  PHASE_LABEL[callPhase({ busy: false, speaking: false, callOn: true, muted: false, listener, interim: '' })]

test('listener: start → listening once the browser confirms, and the label says so', () => {
  const { listener, last } = setup()
  listener.start()
  assert.equal(listener.state, 'starting')
  assert.equal(label(listener.state), 'Ξεκινά το μικρόφωνο…')
  last().fireStart()
  assert.equal(listener.state, 'listening')
  assert.equal(label(listener.state), 'Σας ακούω')
})

test('listener: audio-capture does not stop it; it reopens after about 1 second, backing off to 5', () => {
  const { listener, clock, last, sessions } = setup()
  listener.start()
  last().fireStart()
  last().fireError('audio-capture')
  last().fireEnd()
  assert.equal(listener.state, 'recovering')
  assert.equal(label(listener.state), 'Ξεκινά το μικρόφωνο…')
  clock.advance(999)
  assert.equal(sessions(), 1)
  clock.advance(1)
  assert.equal(sessions(), 2, 'reopened after 1 s')

  // Keeps failing: 2 s, 4 s, then 5 s at most, forever.
  const gaps: number[] = []
  for (let i = 0; i < 4; i++) {
    last().fireStart()
    last().fireError(i % 2 ? 'network' : 'audio-capture')
    last().fireEnd()
    const before = sessions()
    let waited = 0
    while (sessions() === before) {
      clock.advance(100)
      waited += 100
    }
    gaps.push(waited)
  }
  assert.deepEqual(gaps, [2000, 4000, 5000, 5000])
  assert.notEqual(listener.state, 'blocked')
})

test('listener: not-allowed blocks it with a Greek reason; "Ακούστε ξανά" (retry) starts it again', () => {
  const { listener, clock, last, sessions } = setup()
  listener.start()
  last().fireError('not-allowed')
  last().fireEnd()
  assert.equal(listener.state, 'blocked')
  assert.equal(listener.blockedReason, BLOCKED_REASONS['not-allowed'])
  assert.equal(label(listener.state), 'Το μικρόφωνο δεν είναι διαθέσιμο. Πατήστε για να δοκιμάσετε ξανά.')
  clock.advance(60_000)
  assert.equal(sessions(), 1, 'no retries on its own')

  listener.retry()
  assert.equal(sessions(), 2)
  last().fireStart()
  assert.equal(listener.state, 'listening')
  assert.equal(listener.blockedReason, null)
})

test('listener: no onstart within 3 seconds aborts the session and starts again, up to 5 times', () => {
  const { listener, clock, last, sessions } = setup()
  listener.start()
  const first = last()
  clock.advance(START_TIMEOUT_MS - 1)
  assert.equal(sessions(), 1)
  clock.advance(1)
  assert.ok(first.aborted, 'stalled session aborted')
  assert.equal(sessions(), 2, 'started again')
  assert.equal(listener.state, 'recovering')

  // Stalls every time: blocked after MAX_START_ATTEMPTS in a row.
  clock.advance(START_TIMEOUT_MS * MAX_START_ATTEMPTS)
  assert.equal(listener.state, 'blocked')
  assert.equal(listener.blockedReason, BLOCKED_REASONS.start_timeout)
  assert.equal(sessions(), MAX_START_ATTEMPTS)
})

test('listener: a session that ends without an error is restarted at once; stop() ends it for good', () => {
  const { listener, clock, last, sessions } = setup()
  listener.start()
  last().fireStart()
  last().fireEnd()
  clock.advance(0)
  assert.equal(sessions(), 2)
  last().fireStart()
  assert.equal(listener.state, 'listening')

  listener.stop()
  assert.equal(listener.state, 'stopped')
  last().fireEnd()
  clock.advance(10_000)
  assert.equal(sessions(), 2)
})

test('screen: closing the scan or the history list restarts the listener', () => {
  const { listener, last, sessions } = setup()
  const base = { callOn: true, muted: false, scanOpen: false, enabled: true }
  syncListener(listener, micWanted(base).open)
  last().fireStart()

  const scan = micWanted({ ...base, scanOpen: true })
  assert.deepEqual(scan, { open: false, reasons: ['scan open'] })
  syncListener(listener, scan.open)
  assert.equal(listener.state, 'stopped')
  syncListener(listener, micWanted(base).open) // scan closed
  assert.equal(sessions(), 2)
  assert.equal(listener.state, 'starting')
  last().fireStart()

  const history = micWanted({ ...base, enabled: false })
  assert.equal(history.open, false)
  syncListener(listener, history.open)
  syncListener(listener, micWanted(base).open) // history closed
  assert.equal(sessions(), 3)

  assert.deepEqual(micWanted({ ...base, muted: true }).reasons, ['muted'])
})

test('phase: the label always matches the real listener state', () => {
  const phase = (listener: ListenerState, extra: Partial<Parameters<typeof callPhase>[0]> = {}) =>
    callPhase({ busy: false, speaking: false, callOn: true, muted: false, listener, interim: '', ...extra })
  assert.equal(phase('listening'), 'listening')
  assert.equal(phase('listening', { interim: 'πες μου' }), 'hearing')
  for (const state of ['idle', 'starting', 'recovering', 'stopped'] as const) assert.equal(phase(state), 'starting')
  assert.equal(phase('blocked'), 'blocked')
  assert.equal(phase('listening', { muted: true }), 'muted')
  assert.equal(PHASE_LABEL.muted, 'Σίγαση')
  assert.equal(phase('blocked', { busy: true }), 'thinking')
  assert.equal(phase('recovering', { speaking: true }), 'speaking')
})
