import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CONFIG,
  bandEnergies,
  breathBands,
  createEssenceEngine,
  createFpsMonitor,
  createSpeechPattern,
  haloAlpha,
  haloEdge,
  haloReach,
  level,
  orbMaxEdge,
  orbRadius,
  paletteFor,
  smoothBands,
  smoothStep,
  type AudioContextLike,
  type Ctx2D,
  type EngineDeps,
} from '../src/components/visual/essence.ts'
import { bubbleShowsOrb, orbModeFor, showsEssence } from '../src/features/agent/essenceMode.ts'

// The speaking-essence orb and its halo (assistant page, low-vision and sighted users).

/** A canvas context that records what is drawn. */
function fakeCtx() {
  const calls: string[] = []
  const ctx = {
    canvas: { width: 0, height: 0 },
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '' as unknown,
    filter: 'none',
    fills: [] as unknown[],
    setTransform: () => calls.push('setTransform'),
    fillRect: () => calls.push('fillRect'),
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    fill() {
      calls.push('fill')
      ctx.fills.push(ctx.fillStyle)
    },
    save: () => {},
    restore: () => {},
    createRadialGradient: () => ({ addColorStop: () => {} }),
  }
  return { ctx, calls }
}

/** A manual animation clock. */
function fakeFrames() {
  let next = 1
  const pending = new Map<number, (now: number) => void>()
  return {
    pending,
    request: (cb: (now: number) => void) => (pending.set(next, cb), next++),
    cancel: (id: number) => void pending.delete(id),
    /** Runs one frame at `now` for every callback waiting. */
    tick(now: number) {
      const due = [...pending.values()]
      pending.clear()
      due.forEach((cb) => cb(now))
    },
  }
}

function setup(over: Partial<EngineDeps> = {}) {
  const { ctx, calls } = fakeCtx()
  const frames = fakeFrames()
  let now = 0
  let speaking = false
  let boundary: (() => void) | null = null
  const engine = createEssenceEngine({
    ctx: ctx as unknown as Ctx2D,
    size: () => ({ width: 360, height: 400 }),
    devicePixelRatio: 3,
    requestFrame: frames.request,
    cancelFrame: frames.cancel,
    now: () => now,
    background: () => '#f2f4ef',
    reducedMotion: false,
    attention: false,
    mobile: false,
    speaking: () => speaking,
    onBoundary: (cb) => ((boundary = cb), () => (boundary = null)),
    random: mulberry(7),
    ...over,
  })
  return {
    engine,
    ctx,
    calls,
    frames,
    setSpeaking: (v: boolean) => (speaking = v),
    boundary: () => boundary,
    /** Runs frames for `seconds` at `fps`. */
    run(seconds: number, fps = 60) {
      const step = 1000 / fps
      for (let i = 0; i < seconds * fps; i++) {
        now += step
        frames.tick(now)
      }
    },
  }
}

/** Deterministic random numbers. */
function mulberry(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A fake microphone with an analyser that returns `bins`. */
function fakeAudio(bins: number[]) {
  const log = { closed: 0, stopped: 0, connected: 0 }
  const stream = { getTracks: () => [{ stop: () => log.stopped++ }] }
  const create = (): AudioContextLike => ({
    createMediaStreamSource: () => ({ connect: () => log.connected++ }),
    createAnalyser: () => ({
      fftSize: 0,
      smoothingTimeConstant: 0,
      frequencyBinCount: bins.length,
      getByteFrequencyData: (array: Uint8Array) => array.set(bins),
    }),
    close: () => void log.closed++,
  })
  return { log, stream, create }
}

test('energy mapping: bands, gains and smoothing give the expected values', () => {
  // 256 bins: bass 0–20, mid 20–89, treble 89–255.
  const bins = new Array(256).fill(0)
  for (let i = 0; i < 20; i++) bins[i] = 255
  for (let i = 20; i < 89; i++) bins[i] = 102
  assert.deepEqual(bandEnergies(bins), { bass: 1, mid: (102 / 255) * 1.1, treble: 0 })
  const quiet = new Array(256).fill(51)
  const b = bandEnergies(quiet)
  assert.ok(Math.abs(b.bass - 0.2 * 1.4) < 1e-9)
  assert.ok(Math.abs(b.treble - 0.2 * 1.6) < 1e-9)
  // Fast up (attack 0.6), slow down (release 0.15).
  assert.equal(CONFIG.attack, 0.6)
  assert.equal(CONFIG.release, 0.15)
  assert.ok(Math.abs(smoothStep(0, 1) - 0.6) < 1e-12)
  assert.ok(Math.abs(smoothStep(1, 0) - 0.85) < 1e-12)
  const s = smoothBands({ bass: 0, mid: 1, treble: 0.5 }, { bass: 1, mid: 0, treble: 0.5 })
  assert.ok(Math.abs(s.bass - 0.6) < 1e-12 && Math.abs(s.mid - 0.85) < 1e-12 && s.treble === 0.5)
  assert.equal(CONFIG.analyser.fftSize, 512)
  assert.equal(CONFIG.analyser.smoothing, 0.6)
})

test('speaking without audio: a 4–6 Hz pattern with pauses, word pulses, idle when speech stops', () => {
  const pattern = createSpeechPattern(mulberry(3))
  const values: number[] = []
  for (let i = 0; i < 600; i++) values.push(level(pattern.step(1 / 60, true)))
  // Roughly 4–6 rises a second over 10 s (pauses make it fewer, never more).
  let rises = 0
  for (let i = 1; i < values.length; i++) if (values[i - 1] < 0.4 && values[i] >= 0.4) rises++
  assert.ok(rises >= 25 && rises <= 60, `${rises} rises in 10 s`)
  assert.ok(values.some((v) => v === 0), 'random pauses')
  const before = level(pattern.step(1 / 60, true))
  pattern.pulse(10_000)
  pattern.pulse(10_100) // too soon: ignored (never more than 3 a second)
  assert.ok(level(pattern.step(1 / 60, true)) >= Math.min(1, before * 0.5))
  assert.deepEqual(pattern.step(1 / 60, false), { bass: 0, mid: 0, treble: 0 })
})

test('mode switch: palette, halo colour and energy source change', () => {
  const audio = fakeAudio(new Array(256).fill(120))
  const t = setup({ createAudioContext: audio.create })
  t.engine.start()
  assert.equal(t.engine.mode, 'idle')
  assert.equal(t.engine.source, 'idle')
  assert.equal(t.engine.palette.hue, 130)

  t.engine.setMode('speaking')
  assert.equal(t.engine.source, 'speech-pattern')
  assert.equal(t.engine.palette, paletteFor('speaking'))

  t.engine.setMode('listening', null)
  assert.equal(t.engine.source, 'breathing', 'no stream: breathing, no analyser')
  assert.equal(t.engine.palette.hue, 205)
  assert.ok(paletteFor('listening').haloLight > paletteFor('listening').light, 'a lighter blue-teal halo')
  assert.ok(paletteFor('speaking').haloLight > paletteFor('speaking').light, 'a lighter green halo')

  t.engine.setMode('listening', audio.stream)
  assert.equal(t.engine.source, 'analyser')
  t.run(0.5)
  assert.ok(t.engine.bands.bass > 0.5, 'the analyser drives the bands')
  // The halo is drawn in the current palette.
  assert.ok(t.ctx.fills.some((f) => typeof f === 'string' && f.startsWith(`hsla(${CONFIG.palettes.listening.haloHue},`)))

  t.engine.setMode('speaking')
  assert.equal(audio.log.closed, 1, 'leaving listening closes the AudioContext')
  assert.equal(audio.log.stopped, 1, '…and stops the microphone tracks')
  t.run(0.5)
  assert.ok(t.ctx.fills.some((f) => typeof f === 'string' && f.startsWith(`hsla(${CONFIG.palettes.speaking.haloHue},`)))
  t.engine.dispose()
})

test('speaking follows speaker.state.speaking: back to idle energy when it stops; word boundaries pulse', () => {
  const t = setup()
  t.engine.start()
  t.engine.setMode('speaking')
  t.setSpeaking(true)
  t.run(2)
  const talking = t.engine.glow
  t.setSpeaking(false)
  t.run(3)
  assert.ok(t.engine.glow < talking, 'drops back to idle')
  assert.ok(level(t.engine.bands) < 0.2)
  assert.equal(typeof t.boundary(), 'function', 'subscribed to word boundaries')
  t.engine.dispose()
  assert.equal(t.boundary(), null, 'unsubscribed on unmount')
})

test('the halo stays outside the orb at every frame and every angle', () => {
  const R = 50
  for (let f = 0; f < 600; f++) {
    const time = f / 60
    const bands = { bass: (f % 37) / 36, mid: (f % 23) / 22, treble: (f % 11) / 10 }
    for (const factor of [0, 0.5, 1]) {
      const orbMax = orbMaxEdge(R, level(bands), factor)
      for (let layer = 0; layer < CONFIG.halo.layers.length; layer++) {
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 36) {
          assert.ok(haloEdge(layer, R, a, time, bands, factor, true) > orbMax, `frame ${f} layer ${layer}`)
        }
      }
    }
  }
  // In the running engine too, frame after frame.
  const t = setup()
  t.engine.start()
  t.engine.setMode('speaking')
  t.setSpeaking(true)
  for (let i = 0; i < 300; i++) {
    t.run(1 / 60)
    const h = t.engine.lastHalo
    if (h) assert.ok(h.min > h.orbMax, `${h.min} > ${h.orbMax}`)
  }
  t.engine.dispose()
})

test('halo values: three layers at 1.3–1.9 radii, alpha 0.06–0.14, blur 30–60px; it fits its box', () => {
  const layers = CONFIG.halo.layers
  assert.equal(layers.length, 3)
  for (const [i, l] of layers.entries()) {
    assert.ok(l.scale >= 1.3 && l.scale <= 1.9)
    assert.ok(l.blur >= 30 && l.blur <= 60)
    for (const treble of [0, 0.5, 1]) {
      const a = haloAlpha(i, treble)
      assert.ok(a >= 0.06 && a <= 0.14, `${a}`)
    }
  }
  assert.ok(haloAlpha(0, 1) > haloAlpha(0, 0), 'brightens with treble')
  assert.ok(CONFIG.halo.speedFactor < 1, 'slower than the orb')
  assert.ok(CONFIG.halo.wisps.cap <= 40)
  // The widest halo stays inside the canvas: never under the text below it.
  for (const [w, h] of [[320, 240], [390, 500], [600, 300]]) {
    const R = orbRadius(w, h, 'speaking')
    assert.ok(R * haloReach() <= Math.min(w, h) / 2 + 1e-9, `${w}×${h}`)
  }
  assert.ok(orbRadius(390, 500, 'listening') < orbRadius(390, 500, 'speaking'), 'a smaller orb while listening')
})

test('low frame rate: the halo turns off after two seconds; the orb stays', () => {
  const monitor = createFpsMonitor()
  let now = 0
  for (let i = 0; i < 60; i++) monitor.frame((now += 16.7))
  assert.equal(monitor.haloOn, true)
  for (let i = 0; i < 30 * 1.5; i++) monitor.frame((now += 33)) // 30 fps for 1.5 s
  assert.equal(monitor.haloOn, true, 'not yet')
  for (let i = 0; i < 30; i++) monitor.frame((now += 33))
  assert.equal(monitor.haloOn, false)

  const t = setup()
  t.engine.start()
  t.run(1)
  t.run(3, 25)
  assert.equal(t.engine.haloOn, false)
  assert.equal(t.engine.lastHalo, null, 'no halo drawn')
  assert.equal(t.engine.wispCount, 0)
  assert.ok(t.calls.includes('fill'), 'the orb is still drawn')
  t.engine.dispose()
})

test('particles stay under the cap; wisps under theirs', () => {
  const t = setup()
  t.engine.start()
  t.engine.setMode('speaking')
  t.setSpeaking(true)
  t.run(6)
  assert.ok(t.engine.particleCount > 0 && t.engine.particleCount <= CONFIG.particles.cap)
  assert.ok(t.engine.wispCount > 0 && t.engine.wispCount <= CONFIG.halo.wisps.cap)
  assert.ok(t.ctx.canvas.width <= 360 * CONFIG.dprCap, 'device pixel ratio capped at 1.5')
  t.engine.dispose()
})

test('brightness never flashes faster than three times a second', () => {
  const t = setup()
  t.engine.start()
  t.engine.setMode('speaking')
  t.setSpeaking(true)
  const glow: number[] = []
  for (let i = 0; i < 600; i++) {
    t.run(1 / 60)
    glow.push(t.engine.glow)
  }
  // Count swings of at least 0.1 (up then down) per second.
  let swings = 0
  let dir = 0
  let pivot = glow[0]
  for (const g of glow) {
    if (dir >= 0 && g < pivot - 0.1) {
      swings++
      dir = -1
      pivot = g
    } else if (dir <= 0 && g > pivot + 0.1) {
      dir = 1
      pivot = g
    } else if ((dir >= 0 && g > pivot) || (dir < 0 && g < pivot)) pivot = g
  }
  assert.ok(swings / 10 <= 3, `${swings} swings in 10 s`)
  t.engine.dispose()
})

test('reduced motion: one still frame, no animation loop, no trails or wisps', () => {
  const t = setup({ reducedMotion: true })
  t.engine.start()
  assert.equal(t.engine.running, false)
  assert.equal(t.frames.pending.size, 0)
  assert.ok(t.calls.includes('fill'), 'a frame was drawn')
  assert.equal(t.ctx.globalAlpha, 1, 'no trail fade')
  assert.equal(t.engine.particleCount, 0)
  assert.equal(t.engine.wispCount, 0)
  t.engine.setMode('listening')
  assert.equal(t.engine.palette.hue, 205, 'the still frame follows the state')
  assert.equal(t.frames.pending.size, 0)
})

test('attention need: no trails, drift, wisps or halo wobble; only the breathing', () => {
  const t = setup({ attention: true })
  t.engine.start()
  t.engine.setMode('speaking')
  t.setSpeaking(true)
  t.run(4)
  assert.equal(t.engine.source, 'breathing')
  assert.equal(t.engine.particleCount, 0)
  assert.equal(t.engine.wispCount, 0)
  // No wobble: the halo is a circle (only breathing and bass swell change it).
  const b = breathBands(1)
  const radii = [0, 1, 2, 3].map((a) => haloEdge(0, 50, a, 1, b, 0, true))
  assert.ok(radii.every((r) => Math.abs(r - radii[0]) < 1e-9))
  t.engine.dispose()
})

test('the tab hidden pauses the loop; unmount leaves no frame, AudioContext or microphone track', () => {
  const audio = fakeAudio(new Array(256).fill(80))
  const t = setup({ createAudioContext: audio.create })
  t.engine.start()
  t.engine.setMode('listening', audio.stream)
  t.run(0.2)
  assert.equal(t.engine.audioOpen, true)
  t.engine.pause()
  assert.equal(t.frames.pending.size, 0)
  t.engine.start()
  assert.equal(t.frames.pending.size, 1)
  t.engine.dispose()
  assert.equal(t.frames.pending.size, 0, 'no leftover animation frame')
  assert.equal(audio.log.closed, 1, 'AudioContext closed')
  assert.equal(audio.log.stopped, 1, 'microphone track stopped')
  assert.equal(t.engine.audioOpen, false)
  t.engine.start()
  assert.equal(t.frames.pending.size, 0, 'nothing restarts after unmount')
})

test('an AudioContext that fails falls back to breathing', () => {
  const t = setup({
    createAudioContext: () => {
      throw new Error('denied')
    },
  })
  t.engine.start()
  t.engine.setMode('listening', { getTracks: () => [] })
  assert.equal(t.engine.source, 'breathing')
  t.engine.dispose()
})

test('the orb renders on the assistant page in every mode, blind included', () => {
  assert.equal(showsEssence('blind'), true)
  assert.equal(showsEssence('low-vision'), true)
  assert.equal(showsEssence('off'), true)
  const page = readFileSync('src/features/agent/AgentScreen.tsx', 'utf8')
  assert.match(page, /const essence = showsEssence\(useSettings\(\)\.assistantMode\)/)
  assert.match(page, /\{essence && \(/)
  assert.ok(!/call__orb/.test(page), 'no separate blind-mode circle')
  assert.match(page, /micStream=\{null\}/, 'no second microphone stream beside the call listener')
  assert.equal(orbModeFor('speaking', true), 'speaking')
  assert.equal(orbModeFor('speaking', false), 'idle')
  assert.equal(orbModeFor('hearing', false), 'listening')
  assert.equal(orbModeFor('thinking', false), 'idle')
})

test('the canvas is decoration: aria-hidden, no live region; the state stays in text', () => {
  const orb = readFileSync('src/components/visual/EssenceOrb.tsx', 'utf8')
  assert.match(orb, /className=\{className \? `essence-orb \$\{className\}` : 'essence-orb'\} aria-hidden="true"/)
  assert.ok(!/aria-live|role="status"/.test(orb))
  const page = readFileSync('src/features/agent/AgentScreen.tsx', 'utf8')
  assert.match(page, /<p className="call__phase" role="status">/)
})

/** WCAG contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

test('text over the orb area keeps its contrast: the status, caption, transcript and controls are on solid panels', () => {
  const css = readFileSync('src/features/agent/agent.css', 'utf8')
  assert.match(css, /\.call--essence \.call__phase,\s*\.call--essence \.call__caption\s*\{[^}]*background:\s*var\(--color-surface\)/)
  assert.match(css, /\.call__transcript\s*\{[^}]*background:\s*var\(--color-bg\)/)
  assert.match(css, /\.call-controls\s*\{[^}]*background:\s*var\(--color-surface\)/)
  // The orb has its own box; the text is never drawn over the canvas.
  assert.match(css, /\.call__essence\s*\{[^}]*position:\s*relative/)
  const tokens = readFileSync('src/styles/tokens.css', 'utf8')
  const value = (name: string, from = tokens) => from.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))![1]
  const hc = tokens.slice(tokens.indexOf(":root[data-high-contrast='true'] {"))
  for (const [text, panel] of [
    [value('color-text'), value('color-surface')],
    [value('color-text-muted'), value('color-surface')],
    [value('color-text', hc), value('color-surface', hc)],
    [value('color-text-muted', hc), value('color-surface', hc)],
  ]) {
    assert.ok(contrast(text, panel) >= 4.5, `${text} on ${panel}: ${contrast(text, panel).toFixed(2)}`)
  }
})

test('a see-through canvas is cleared each frame instead of painted, with no trails', () => {
  const cleared: string[] = []
  const t = setup({ transparent: true })
  ;(t.ctx as unknown as { clearRect: () => void }).clearRect = () => void cleared.push('clear')
  t.engine.start()
  t.run(0.5)
  assert.ok(cleared.length > 0, 'cleared')
  assert.ok(!t.calls.includes('fillRect'), 'no page-colour fill')
  t.engine.dispose()
})

test('blind mode: the orb is aria-hidden, never a live region, a still frame under reduced motion, calm with attention', () => {
  assert.equal(showsEssence('blind'), true)
  const orb = readFileSync('src/components/visual/EssenceOrb.tsx', 'utf8')
  assert.match(orb, /aria-hidden="true"/)
  assert.ok(!/aria-live|role=/.test(orb))
  // The state stays in text on the page.
  const page = readFileSync('src/features/agent/AgentScreen.tsx', 'utf8')
  assert.match(page, /<p className="call__phase" role="status">/)
  // Reduced motion: one still frame, no loop.
  const still = setup({ reducedMotion: true })
  still.engine.start()
  still.engine.setMode('speaking')
  assert.equal(still.engine.running, false)
  assert.equal(still.frames.pending.size, 0)
  assert.ok(still.calls.includes('fill'), 'a frame was drawn')
  still.engine.dispose()
  // Attention: breathing only, no particles or wisps.
  const calm = setup({ attention: true })
  calm.engine.start()
  calm.engine.setMode('speaking')
  calm.run(2)
  assert.equal(calm.engine.source, 'breathing')
  assert.equal(calm.engine.particleCount, 0)
  assert.equal(calm.engine.wispCount, 0)
  calm.engine.dispose()
})

test('the bubble panel shows the orb only while speaking or listening, with the page\'s mapping', () => {
  assert.equal(bubbleShowsOrb(orbModeFor('speaking', true)), true)
  assert.equal(bubbleShowsOrb(orbModeFor('listening', false)), true)
  assert.equal(bubbleShowsOrb(orbModeFor('hearing', false)), true)
  for (const phase of ['thinking', 'off', 'muted', 'starting', 'blocked'] as const) {
    assert.equal(bubbleShowsOrb(orbModeFor(phase, false)), false, `${phase}: hidden, the panel stays calm`)
  }
  assert.equal(bubbleShowsOrb(orbModeFor('speaking', false)), false, 'speaking phase, but no speech playing: hidden')

  const bubble = readFileSync('src/features/agent/AssistantBubble.tsx', 'utf8')
  assert.match(bubble, /const orbMode = orbModeFor\(phase, speakerState\.speaking\)/)
  assert.match(bubble, /\{bubbleShowsOrb\(orbMode\) && <EssenceOrb mode=\{orbMode\} micStream=\{null\}/)
  assert.equal(bubble.match(/<EssenceOrb/g)!.length, 1, 'in the panel only, not on the small button')
  // The text state stays in the panel, beside the orb's slot.
  assert.match(bubble, /<span role="status">\{status \|\| PHASE_LABEL\[phase\]\}<\/span>\s*<\/p>\s*\{\/\*[\s\S]*?\*\/\}\s*<div className="assistant-panel__essence">/)
  // A fixed slot, reserved even when empty, so no control or touch target moves; it takes no taps.
  const css = readFileSync('src/features/agent/bubble.css', 'utf8')
  assert.match(css, /\.assistant-panel__essence \{[^}]*width: 48px;[^}]*height: 48px;[^}]*pointer-events: none;/)
  // Reduced motion: the engine's still frame, and only while shown (speaking or listening).
  const still = setup({ reducedMotion: true })
  still.engine.start()
  still.engine.setMode('listening', null)
  assert.equal(still.engine.running, false)
  still.engine.dispose()
})
