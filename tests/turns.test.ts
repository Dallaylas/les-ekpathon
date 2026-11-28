import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { MIC_REOPEN_DELAY_MS, canSend, createMicGate, turnState, type TurnInputs, type TurnState } from '../src/features/agent/turns.ts'
import { callRelay } from '../src/features/agent/relayClient.ts'
import { createToolRouter, runAgentTurn } from '../src/features/agent/agent.ts'
import { DOSE_REPLY, EMERGENCY_REPLY } from '../src/features/agent/safety.ts'
import handler, { STYLE_PROMPTS, SYSTEM_PROMPT, systemPromptFor } from '../api/agent.js'

// --- A manual clock and a fake listener ---------------------------------------------
function setup() {
  let now = 0
  const pending: { at: number; fn: () => void; id: number }[] = []
  let nextId = 1
  const timers = {
    setTimeout: (fn: () => void, ms: number) => {
      const id = nextId++
      pending.push({ at: now + ms, fn, id })
      return id
    },
    clearTimeout: (id: unknown) => {
      const i = pending.findIndex((t) => t.id === id)
      if (i >= 0) pending.splice(i, 1)
    },
  }
  const advance = (ms: number) => {
    now += ms
    for (const t of pending.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)) {
      pending.splice(pending.indexOf(t), 1)
      t.fn()
    }
  }
  const mic = { open: false, starts: 0, stops: 0 }
  const gate = createMicGate({
    start: () => {
      mic.open = true
      mic.starts++
    },
    stop: () => {
      mic.open = false
      mic.stops++
    },
    timers,
  })
  return { gate, mic, advance }
}

const base: TurnInputs = { callOn: true, muted: false, covered: false, busy: false, speaking: false }
const turn = (patch: Partial<TurnInputs> = {}): TurnState => turnState({ ...base, ...patch })

test('turn states: listening, thinking, speaking, muted, off', () => {
  assert.equal(turn(), 'listening')
  assert.equal(turn({ busy: true }), 'thinking')
  assert.equal(turn({ speaking: true }), 'speaking')
  assert.equal(turn({ muted: true, speaking: true }), 'muted')
  assert.equal(turn({ callOn: false }), 'off')
  assert.equal(turn({ covered: true }), 'off', 'scanner or history open')
})

test('the microphone is never open while thinking or speaking, and reopens 500 ms after speech ends', () => {
  const { gate, mic, advance } = setup()
  gate.update(turn())
  advance(MIC_REOPEN_DELAY_MS)
  assert.equal(mic.open, true, "the user's turn")

  gate.update(turn({ busy: true }))
  assert.equal(mic.open, false, 'closed at once while thinking')
  gate.update(turn({ speaking: true }))
  advance(10_000)
  assert.equal(mic.open, false, 'still closed while speaking')

  gate.update(turn()) // speech ended
  advance(MIC_REOPEN_DELAY_MS - 1)
  assert.equal(mic.open, false, 'not before the pause')
  advance(1)
  assert.equal(mic.open, true)

  // Speech starting again inside the pause: the microphone never opened.
  gate.update(turn({ speaking: true }))
  gate.update(turn())
  advance(200)
  gate.update(turn({ speaking: true }))
  advance(1000)
  assert.equal(mic.open, false)
})

test('words said while thinking or speaking are not sent; only the listening turn sends', () => {
  assert.equal(canSend('listening'), true)
  for (const state of ['thinking', 'speaking', 'muted', 'off'] as const) assert.equal(canSend(state), false, state)
})

test('Σταμάτα: speech stops and the microphone opens (after the short pause)', () => {
  const { gate, mic, advance } = setup()
  gate.update(turn({ speaking: true }))
  advance(1000)
  assert.equal(mic.open, false)
  // stopSpeaking(): speaker.stop() → speaking false, busy false → the user's turn.
  gate.update(turn({ speaking: false, busy: false }))
  advance(MIC_REOPEN_DELAY_MS)
  assert.equal(mic.open, true)
})

test('Σίγαση closes the microphone (and speech); a second press opens it', () => {
  const { gate, mic, advance } = setup()
  gate.update(turn())
  advance(MIC_REOPEN_DELAY_MS)
  assert.equal(mic.open, true)
  // Muting while speaking: the turn is "muted", not "speaking" (speech is stopped too).
  assert.equal(turn({ muted: true, speaking: true }), 'muted')
  gate.update(turn({ muted: true }))
  assert.equal(mic.open, false)
  advance(10_000)
  assert.equal(mic.open, false)
  gate.update(turn({ muted: false }))
  advance(MIC_REOPEN_DELAY_MS)
  assert.equal(mic.open, true)
})

// --- Reply style -------------------------------------------------------------------

function fakeFetch(seen: unknown[]) {
  return (async (_url: string, init: RequestInit) => {
    seen.push(JSON.parse(String(init.body)))
    return { ok: true, status: 200, json: async () => ({ message: { content: 'ok' } }) }
  }) as unknown as typeof fetch
}

test('the relay request has style "full" for the page and "short" for the bubble, and no other new field', async () => {
  const seen: Record<string, unknown>[] = []
  const messages = [{ role: 'user' as const, content: 'γεια' }]
  await callRelay(messages, undefined, 'full', fakeFetch(seen))
  await callRelay(messages, undefined, 'short', fakeFetch(seen))
  assert.deepEqual(seen.map((body) => Object.keys(body).sort()), [
    ['messages', 'style'],
    ['messages', 'style'],
  ])
  assert.deepEqual(seen.map((body) => body.style), ['full', 'short'])
})

test("the relay's system prompt has the full or short rule for each style; dosing rules in both", () => {
  assert.match(STYLE_PROMPTS.full, /up to 5 short sentences/)
  assert.match(STYLE_PROMPTS.full, /τι υπάρχει εδώ/)
  assert.match(STYLE_PROMPTS.full, /what happens next/)
  assert.match(STYLE_PROMPTS.short, /at most 2 sentences/)
  assert.match(STYLE_PROMPTS.short, /κάτω δεξιά/)
  for (const style of ['full', 'short'] as const) {
    const prompt = systemPromptFor(style)
    assert.ok(prompt.startsWith(SYSTEM_PROMPT))
    assert.ok(prompt.includes(STYLE_PROMPTS[style]))
    assert.match(prompt, /Never give dosing advice/)
    assert.match(prompt, /Explain only the leaflet text/)
  }
  assert.ok(!systemPromptFor('full').includes(STYLE_PROMPTS.short))
})

// --- The relay handler with a style -------------------------------------------------

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

function makeRes() {
  const res = { statusCode: 0, body: undefined as unknown, headers: {} as Record<string, string> }
  return Object.assign(res, {
    status(code: number) {
      res.statusCode = code
      return res
    },
    json(value: unknown) {
      res.body = value
      return res
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value
    },
  })
}

test('the relay sends the style rule to the model, and rejects an unknown style', async () => {
  process.env.GEMINI_API_KEY = 'k'
  process.env.GEMINI_MODEL = 'm'
  let system = ''
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    system = JSON.parse(String(init.body)).messages[0].content
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'ok' } }] }) }
  }) as unknown as typeof fetch
  const body = (style: unknown) => ({ messages: [{ role: 'user', content: 'γεια' }], style })

  await handler({ method: 'POST', headers: {}, body: body('short') }, makeRes())
  assert.ok(system.includes(STYLE_PROMPTS.short))
  await handler({ method: 'POST', headers: {}, body: body('full') }, makeRes())
  assert.ok(system.includes(STYLE_PROMPTS.full))

  const bad = makeRes()
  await handler({ method: 'POST', headers: {}, body: body('loud') }, bad)
  assert.equal(bad.statusCode, 400)
})

test('the emergency and dose checks still run before the model, in both styles', async () => {
  for (const style of ['full', 'short'] as const) {
    const seen: unknown[] = []
    const relay = (messages: Parameters<typeof callRelay>[0], signal?: AbortSignal) =>
      callRelay(messages, signal, style, fakeFetch(seen))
    const router = createToolRouter({})
    const emergency = await runAgentTurn({ history: [], userText: 'δεν αναπνέω', relay, router })
    const dose = await runAgentTurn({ history: [], userText: 'πόσα χάπια να πάρω;', relay, router })
    assert.equal(emergency.reply, EMERGENCY_REPLY, style)
    assert.equal(dose.reply, DOSE_REPLY, style)
    assert.equal(seen.length, 0, `${style}: no model call`)
  }
})
