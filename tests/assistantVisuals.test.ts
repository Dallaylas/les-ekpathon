import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ASSISTANT_BLUE, IDLE_PULSE_MS, STATE_LABELS, bubbleState, createIdlePulse } from '../src/features/agent/bubbleLayout.ts'

const bubbleCss = readFileSync('src/features/agent/bubble.css', 'utf8')
const agentCss = readFileSync('src/features/agent/agent.css', 'utf8')
const bubbleTsx = readFileSync('src/features/agent/AssistantBubble.tsx', 'utf8')

/** Rules as [selector, body], outside @media blocks too (good enough for these flat files). */
function rules(css: string): [string, string][] {
  const out: [string, string][] = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(clean))) out.push([m[1].trim(), m[2]])
  return out
}

test('reduced motion removes every animation in the assistant CSS', () => {
  const animated = rules(bubbleCss).filter(([selector, body]) => /animation:(?!\s*none)/.test(body) && !selector.startsWith('@'))
  assert.ok(animated.length >= 4, 'pulse, ring, dots and wave')
  // Every animated element sits inside the assistant layer...
  for (const [selector] of animated) assert.match(selector, /^\.assistant-/, selector)
  // ...and the reduced-motion rule switches off animation for the whole layer.
  const reduced = bubbleCss.slice(bubbleCss.indexOf('@media (prefers-reduced-motion: reduce)'))
  assert.match(reduced, /\.assistant-layer,\s*\.assistant-layer \*\s*\{\s*animation: none !important;/)
  // The assistant page has no CSS motion: its only movement is the orb's canvas, which follows reduced motion itself.
  assert.ok(!/animation:|@keyframes/.test(agentCss.replace(/\/\*[\s\S]*?\*\//g, '')))
})

test('nothing flashes more than three times per second', () => {
  const durations = [...bubbleCss.matchAll(/animation:\s*[\w-]+\s+([\d.]+)(m?s)/g)].map(([, n, unit]) => (unit === 'ms' ? Number(n) / 1000 : Number(n)))
  assert.ok(durations.length >= 4)
  for (const seconds of durations) assert.ok(1 / seconds <= 3, `${seconds}s cycle`)
})

test('animated elements are aria-hidden and add no live region', () => {
  for (const cls of ['assistant-ring', 'assistant-dots', 'assistant-wave', 'assistant-label', 'assistant-tag']) {
    const tags = [...bubbleTsx.matchAll(new RegExp(`<span[^>]*${cls}[^>]*>`, 'g'))].map((m) => m[0])
    assert.ok(tags.length > 0, cls)
    for (const tag of tags) {
      assert.match(tag, /aria-hidden="true"/, tag)
      assert.ok(!/role=|aria-live/.test(tag), tag)
    }
  }
})

test('each state has a text label', () => {
  for (const state of ['idle', 'listening', 'thinking', 'speaking', 'muted'] as const) assert.ok(STATE_LABELS[state].trim(), state)
  assert.equal(STATE_LABELS.thinking, 'Σκέφτομαι…')
  assert.equal(bubbleState({ muted: false, listening: true, turn: 'listening' }), 'listening')
  assert.equal(bubbleState({ muted: false, listening: false, turn: 'thinking' }), 'thinking')
  assert.equal(bubbleState({ muted: false, listening: false, turn: 'speaking' }), 'speaking')
  assert.equal(bubbleState({ muted: true, listening: true, turn: 'speaking' }), 'muted')
  assert.equal(bubbleState({ muted: false, listening: false, turn: 'listening' }), 'idle')
})

test('the breathing pulse stops after 10 seconds idle and restarts on the next touch', () => {
  let now = 0
  const pending: { at: number; fn: () => void; id: number }[] = []
  let id = 0
  const timers = {
    setTimeout: (fn: () => void, ms: number) => (pending.push({ at: now + ms, fn, id: ++id }), id),
    clearTimeout: (t: unknown) => {
      const i = pending.findIndex((p) => p.id === t)
      if (i >= 0) pending.splice(i, 1)
    },
  }
  const advance = (ms: number) => {
    now += ms
    for (const p of pending.filter((p) => p.at <= now)) {
      pending.splice(pending.indexOf(p), 1)
      p.fn()
    }
  }
  const states: boolean[] = []
  const pulse = createIdlePulse({ onChange: (on) => states.push(on), timers })
  pulse.touch()
  assert.equal(pulse.on, true)
  advance(IDLE_PULSE_MS - 1)
  assert.equal(pulse.on, true)
  pulse.touch() // interaction: the 10 s start again
  advance(IDLE_PULSE_MS - 1)
  assert.equal(pulse.on, true)
  advance(1)
  assert.equal(pulse.on, false, 'stopped after 10 s idle')
  pulse.touch()
  assert.equal(pulse.on, true, 'restarted by the next touch')
  assert.deepEqual(states, [true, false, true])
})

// --- Contrast (WCAG 2) -------------------------------------------------------------
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

test('the bubble and the state colours have at least 4.5:1 contrast', () => {
  const pairs: [string, string, string][] = [
    ['white icon on the assistant blue', '#ffffff', ASSISTANT_BLUE],
    ['white icon while speaking', '#ffffff', '#0d47a1'],
    ['muted icon on grey', '#424242', '#e0e0e0'],
    ['label text (idle, thinking, speaking)', '#0d47a1', '#ffffff'],
    ['label text (listening)', '#1b5e20', '#ffffff'],
    ['label text (muted)', '#424242', '#ffffff'],
    ['"Ακούω" tag', '#ffffff', '#1b5e20'],
  ]
  for (const [name, fg, bg] of pairs) assert.ok(contrast(fg, bg) >= 4.5, `${name}: ${contrast(fg, bg).toFixed(2)}:1`)
  assert.ok(bubbleCss.includes(ASSISTANT_BLUE), 'the CSS uses the same blue')
})
