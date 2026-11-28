// The "speaking essence" behind the assistant: an orb of soft layers with a
// bright core, particles that leave soft trails, and an outer halo that
// drifts around it. Canvas 2D only, no libraries. Everything visual is in
// CONFIG; the engine takes its canvas, clock and audio from outside, so
// node:test can run it with fakes. Pure module.

export type OrbMode = 'speaking' | 'listening' | 'idle'

export interface Palette {
  /** Orb and particles. */
  hue: number
  sat: number
  light: number
  /** The outer halo: a lighter tone of the same family. */
  haloHue: number
  haloSat: number
  haloLight: number
}

/** All visual values in one place. */
export const CONFIG = {
  dprCap: 1.5,
  /** Background fill per frame: lower leaves longer particle trails. */
  trailFade: 0.2,
  palettes: {
    speaking: { hue: 130, sat: 55, light: 45, haloHue: 125, haloSat: 50, haloLight: 72 },
    listening: { hue: 205, sat: 60, light: 46, haloHue: 200, haloSat: 55, haloLight: 74 },
  } satisfies Record<'speaking' | 'listening', Palette>,
  orb: {
    /** Orb centre, as a share of the canvas. */
    centerX: 0.5,
    centerY: 0.5,
    /** The orb (with the halo at its widest) fills this share of the room it has. */
    fit: 0.96,
    /** Listening: a smaller orb. */
    listeningScale: 0.8,
    /** How much energy swells the orb. */
    swell: 0.15,
    /** Four soft layers, outside in, then the bright core. */
    layers: [
      { scale: 1.0, blur: 28, alpha: 0.3 },
      { scale: 0.82, blur: 18, alpha: 0.4 },
      { scale: 0.64, blur: 10, alpha: 0.55 },
      { scale: 0.46, blur: 5, alpha: 0.7 },
    ],
    core: { scale: 0.22, alpha: 0.95, light: 92 },
  },
  /** The edge's wobble: sine terms around the circle (k lobes, amplitude, speed in rad/s). */
  wobble: {
    points: 72,
    terms: [
      { k: 3, amp: 0.05, speed: 0.9 },
      { k: 5, amp: 0.03, speed: -1.3 },
      { k: 7, amp: 0.015, speed: 1.7 },
    ],
    /** Energy deepens the wobble by this factor. */
    energyGain: 0.8,
    /** Listening: a calmer wobble. */
    listeningFactor: 0.5,
  },
  halo: {
    /** Three soft layers between 1.3 and 1.9 orb radii; alpha 0.06–0.14 (brightened by treble), blur 30–60px. */
    layers: [
      { scale: 1.3, alpha: 0.1, blur: 30, phase: 1.1 },
      { scale: 1.6, alpha: 0.08, blur: 45, phase: 2.3 },
      { scale: 1.9, alpha: 0.06, blur: 60, phase: 3.7 },
    ],
    alphaMax: 0.14,
    /** Same sine terms as the orb, this much slower, and these phase offsets: a separate essence. */
    speedFactor: 0.4,
    ampFactor: 0.6,
    bassSwell: 0.12,
    trebleBrighten: 0.04,
    breath: { amp: 0.03, hz: 0.12 },
    /** Never closer to the orb than its widest edge times this. */
    clearance: 1.04,
    /** Phones: blur times this. */
    mobileBlurFactor: 0.5,
    /** Below this frame rate for lowFpsMs, the halo turns off (the orb stays). */
    lowFps: 40,
    lowFpsMs: 2000,
    wisps: { cap: 40, perSecond: 5, speed: 10, life: 3.5, size: 1.6, alpha: 0.35 },
  },
  particles: {
    cap: 1200,
    minAlpha: 0.02,
    /** Spawned per second at full energy, and at rest. */
    perSecond: 260,
    perSecondRest: 40,
    speed: 26,
    speedEnergy: 60,
    life: 2.6,
    size: 1.4,
    /** Angular wobble (rad/s) and its rate; outward drift speeds up with distance. */
    wobble: 0.6,
    wobbleRate: 1.7,
    drift: 0.12,
  },
  intro: { pointMs: 300, growMs: 900, burst: 260 },
  /** Frequency bands as shares of the analyser bins, their gains, and the smoothing. */
  bands: { bass: [0, 0.08], mid: [0.08, 0.35], treble: [0.35, 1] } as Record<'bass' | 'mid' | 'treble', [number, number]>,
  gains: { bass: 1.4, mid: 1.1, treble: 1.6 },
  attack: 0.6,
  release: 0.15,
  /** Brightness follows energy through this slower rate per frame, so nothing flashes faster than 3 times a second. */
  glowRate: 0.05,
  analyser: { fftSize: 512, smoothing: 0.6 },
  /** Speaking without audio: a speech-like 4–6 Hz pattern with random pauses, and a pulse per word. */
  speech: { minHz: 4, maxHz: 6, pausePerSecond: 0.7, pauseMs: [180, 600] as [number, number], floor: 0.15, pulse: 0.35, pulseDecay: 6, pulseMinGapMs: 340 },
  /** Idle: two slow sine waves at low amplitude. */
  idle: { base: 0.06, waves: [{ hz: 0.21, amp: 0.05 }, { hz: 0.37, amp: 0.03 }] },
  /** Listening without a microphone stream: slow, steady breathing. */
  breath: { base: 0.12, amp: 0.1, hz: 0.18 },
}

export type Config = typeof CONFIG
export interface Bands {
  bass: number
  mid: number
  treble: number
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function paletteFor(mode: OrbMode, config: Config = CONFIG): Palette {
  return mode === 'listening' ? config.palettes.listening : config.palettes.speaking
}

/** Analyser bins (0–255) → band energies 0–1, with the band gains. */
export function bandEnergies(bins: ArrayLike<number>, config: Config = CONFIG): Bands {
  const n = bins.length
  const band = ([from, to]: [number, number], gain: number) => {
    const a = Math.floor(from * n)
    const b = Math.max(a + 1, Math.floor(to * n))
    let sum = 0
    for (let i = a; i < b && i < n; i++) sum += bins[i]
    return clamp01((sum / (b - a) / 255) * gain)
  }
  return {
    bass: band(config.bands.bass, config.gains.bass),
    mid: band(config.bands.mid, config.gains.mid),
    treble: band(config.bands.treble, config.gains.treble),
  }
}

/** One smoothing step: fast up (attack), slow down (release). */
export function smoothStep(previous: number, target: number, config: Config = CONFIG): number {
  return previous + (target - previous) * (target > previous ? config.attack : config.release)
}

export function smoothBands(previous: Bands, target: Bands, config: Config = CONFIG): Bands {
  return {
    bass: smoothStep(previous.bass, target.bass, config),
    mid: smoothStep(previous.mid, target.mid, config),
    treble: smoothStep(previous.treble, target.treble, config),
  }
}

/** The overall level from the bands. */
export const level = (b: Bands) => clamp01(b.bass * 0.5 + b.mid * 0.35 + b.treble * 0.15)

export function idleBands(t: number, config: Config = CONFIG): Bands {
  const v = config.idle.base + config.idle.waves.reduce((s, w) => s + w.amp * (0.5 + 0.5 * Math.sin(2 * Math.PI * w.hz * t)), 0)
  return { bass: v, mid: v * 0.8, treble: v * 0.5 }
}

export function breathBands(t: number, config: Config = CONFIG): Bands {
  const v = config.breath.base + config.breath.amp * (0.5 + 0.5 * Math.sin(2 * Math.PI * config.breath.hz * t))
  return { bass: v, mid: v * 0.7, treble: v * 0.4 }
}

/** Speech-like energy without audio: a 4–6 Hz syllable rhythm, random pauses, and short pulses at word boundaries. */
export function createSpeechPattern(random: () => number = Math.random, config: Config = CONFIG) {
  const c = config.speech
  let phase = 0
  let hz = c.minHz + random() * (c.maxHz - c.minHz)
  let pauseLeft = 0
  let pulse = 0
  let lastPulseAt = -Infinity
  return {
    /** Advances by dt seconds; returns the target bands (before smoothing). */
    step(dt: number, speaking: boolean): Bands {
      pulse *= Math.exp(-c.pulseDecay * dt)
      if (!speaking) return { bass: 0, mid: 0, treble: 0 }
      if (pauseLeft > 0) pauseLeft -= dt * 1000
      else if (random() < c.pausePerSecond * dt) pauseLeft = c.pauseMs[0] + random() * (c.pauseMs[1] - c.pauseMs[0])
      phase += 2 * Math.PI * hz * dt
      if (phase > 2 * Math.PI) {
        phase -= 2 * Math.PI
        hz = c.minHz + random() * (c.maxHz - c.minHz)
      }
      const syllable = pauseLeft > 0 ? 0 : c.floor + (1 - c.floor) * (0.5 + 0.5 * Math.sin(phase))
      const v = clamp01(syllable * 0.85 + pulse)
      return { bass: v, mid: clamp01(v * 0.9), treble: clamp01(v * 0.6 + pulse) }
    },
    /** A word boundary: a short pulse, at most one per pulseMinGapMs (never more than 3 a second). */
    pulse(nowMs: number) {
      if (nowMs - lastPulseAt < c.pulseMinGapMs) return
      lastPulseAt = nowMs
      pulse = Math.min(1, pulse + c.pulse)
    },
  }
}

// ---- Geometry ----

export interface Shape {
  /** Calm wobble (listening), and the attention need (no wobble). */
  wobbleFactor: number
}

/** Sum of the wobble amplitudes at this energy: the widest an edge can go, as a share of its radius. */
export function wobbleReach(energy: number, factor: number, config: Config = CONFIG): number {
  return config.wobble.terms.reduce((s, w) => s + w.amp, 0) * (1 + config.wobble.energyGain * energy) * factor
}

/** The orb's edge radius at an angle. */
export function orbEdge(R: number, angle: number, t: number, energy: number, factor: number, config: Config = CONFIG): number {
  const gain = (1 + config.wobble.energyGain * energy) * factor
  const w = config.wobble.terms.reduce((s, term) => s + term.amp * Math.sin(term.k * angle + term.speed * t), 0)
  return R * (1 + config.orb.swell * energy) * (1 + w * gain)
}

/** The widest the orb can be right now. */
export const orbMaxEdge = (R: number, energy: number, factor: number, config: Config = CONFIG) =>
  R * (1 + config.orb.swell * energy) * (1 + wobbleReach(energy, factor, config))

/**
 * A halo layer's radius at an angle: the orb's sine terms, slower and with a
 * phase offset; swelled by bass, breathing at rest; never inside the orb.
 */
export function haloEdge(
  layer: number,
  R: number,
  angle: number,
  t: number,
  bands: Bands,
  factor: number,
  breathe: boolean,
  config: Config = CONFIG,
): number {
  const h = config.halo
  const L = h.layers[layer]
  const breath = breathe ? h.breath.amp * Math.sin(2 * Math.PI * h.breath.hz * t + L.phase) : 0
  const w = config.wobble.terms.reduce(
    (s, term) => s + term.amp * h.ampFactor * Math.sin(term.k * angle + term.speed * h.speedFactor * t + L.phase * term.k),
    0,
  )
  const r = R * L.scale * (1 + h.bassSwell * bands.bass + breath) * (1 + w * factor)
  return Math.max(r, orbMaxEdge(R, level(bands), factor, config) * h.clearance)
}

/** The widest the outer halo layer can reach, as a multiple of R. */
export function haloReach(config: Config = CONFIG): number {
  const h = config.halo
  const outer = h.layers[h.layers.length - 1].scale
  const amp = config.wobble.terms.reduce((s, w) => s + w.amp, 0) * h.ampFactor
  return outer * (1 + h.bassSwell + h.breath.amp) * (1 + amp)
}

/** The orb radius that keeps the whole halo inside the canvas. */
export function orbRadius(w: number, h: number, mode: OrbMode, config: Config = CONFIG): number {
  const room = Math.min(w * Math.min(config.orb.centerX, 1 - config.orb.centerX), h * Math.min(config.orb.centerY, 1 - config.orb.centerY))
  const R = (room * config.orb.fit) / haloReach(config)
  return mode === 'listening' ? R * config.orb.listeningScale : R
}

/** Alpha of a halo layer: its base, brightened by treble, never above alphaMax. */
export function haloAlpha(layer: number, treble: number, config: Config = CONFIG): number {
  return Math.min(config.halo.alphaMax, config.halo.layers[layer].alpha + config.halo.trebleBrighten * treble)
}

/** Watches the frame rate: false (halo off) once it stays below lowFps for lowFpsMs. */
export function createFpsMonitor(config: Config = CONFIG) {
  let slowSince: number | null = null
  let last: number | null = null
  let ok = true
  return {
    frame(now: number): boolean {
      if (last !== null && ok) {
        const fps = 1000 / Math.max(1, now - last)
        if (fps < config.halo.lowFps) {
          slowSince ??= last
          if (now - slowSince >= config.halo.lowFpsMs) ok = false
        } else slowSince = null
      }
      last = now
      return ok
    },
    /** After a pause (hidden tab), the gap is not a slow frame. */
    reset() {
      last = null
      slowSince = null
    },
    get haloOn() {
      return ok
    },
  }
}

// ---- The engine ----

/** The part of CanvasRenderingContext2D the engine uses. */
export interface Ctx2D {
  canvas: { width: number; height: number }
  globalAlpha: number
  globalCompositeOperation: string
  fillStyle: unknown
  filter?: string
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
  fillRect(x: number, y: number, w: number, h: number): void
  clearRect?(x: number, y: number, w: number, h: number): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, r: number, a: number, b: number): void
  fill(): void
  save(): void
  restore(): void
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): { addColorStop(offset: number, color: string): void }
}

export interface AnalyserLike {
  fftSize: number
  smoothingTimeConstant: number
  frequencyBinCount: number
  getByteFrequencyData(array: Uint8Array): void
}
export interface AudioContextLike {
  createMediaStreamSource(stream: MediaStreamLike): { connect(node: unknown): void; disconnect?(): void }
  createAnalyser(): AnalyserLike
  close(): Promise<void> | void
}
export interface MediaStreamLike {
  getTracks(): { stop(): void }[]
}

export interface EngineDeps {
  ctx: Ctx2D
  /** CSS pixel size of the canvas's box. */
  size: () => { width: number; height: number }
  devicePixelRatio: number
  requestFrame: (cb: (now: number) => void) => number
  cancelFrame: (id: number) => void
  now: () => number
  /** The page background (tokens.css --color-bg). */
  background: () => string
  reducedMotion: boolean
  /**
   * A see-through canvas: cleared each frame instead of painted with the page
   * colour, so the layer under it shows (and no particle trails). Used where
   * the orb sits over the header's waves (first launch).
   */
  transparent?: boolean
  /** The profile's attention need: no trails, drift, wisps or halo wobble; only breathing. */
  attention: boolean
  /** Phones: a lighter halo blur. */
  mobile: boolean
  /** Whether the assistant is speaking now (speaker.state.speaking). */
  speaking: () => boolean
  /** Word boundaries from the speaker; returns an unsubscribe. */
  onBoundary?: (cb: () => void) => () => void
  createAudioContext?: () => AudioContextLike
  random?: () => number
}

interface Particle {
  angle: number
  dist: number
  speed: number
  seed: number
  age: number
  life: number
}
interface Wisp {
  angle: number
  dist: number
  age: number
}

/** How far the intro (a point growing into the orb) has come, 0 to 1, this long after start. No intro: 1 at once. */
export function introProgress(elapsedMs: number, config: Config = CONFIG): number {
  if (config.intro.growMs <= 0) return elapsedMs >= config.intro.pointMs ? 1 : 0
  return Math.min(1, Math.max(0, (elapsedMs - config.intro.pointMs) / config.intro.growMs))
}

/**
 * The config with an intro of this total length (the point, then the growth).
 * 0: no intro, the orb is drawn whole from the first frame.
 */
export function withIntro(totalMs: number, config: Config = CONFIG): Config {
  const ms = Math.max(0, totalMs)
  const pointMs = Math.min(config.intro.pointMs, Math.round(ms * 0.15))
  return { ...config, intro: { ...config.intro, pointMs, growMs: ms - pointMs } }
}

const hsla = (h: number, s: number, l: number, a: number) => `hsla(${h}, ${s}%, ${l}%, ${a})`
const easeOut = (x: number) => 1 - (1 - x) ** 3

export function createEssenceEngine(deps: EngineDeps, config: Config = CONFIG) {
  const random = deps.random ?? Math.random
  const ctx = deps.ctx
  const speech = createSpeechPattern(random, config)
  const fps = createFpsMonitor(config)
  const animate = !deps.reducedMotion
  const calm = deps.attention
  const blurSupported = 'filter' in ctx

  let mode: OrbMode = 'idle'
  let audio: { context: AudioContextLike; analyser: AnalyserLike; bins: Uint8Array; stream: MediaStreamLike } | null = null
  let bands: Bands = { bass: 0, mid: 0, treble: 0 }
  let glow = 0
  let frameId: number | null = null
  let startedAt = deps.now()
  let lastAt: number | null = null
  let width = 1
  let height = 1
  let particles: Particle[] = []
  let wisps: Wisp[] = []
  let spawnDebt = 0
  let wispDebt = 0
  let burstDone = false
  let disposed = false
  const unsubscribe = deps.onBoundary?.(() => {
    if (mode === 'speaking') speech.pulse(deps.now())
  })

  function resize() {
    const box = deps.size()
    const dpr = Math.min(config.dprCap, deps.devicePixelRatio || 1)
    width = Math.max(1, box.width)
    height = Math.max(1, box.height)
    ctx.canvas.width = Math.round(width * dpr)
    ctx.canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!animate) drawStatic()
  }

  function closeAudio() {
    if (!audio) return
    const { context, stream } = audio
    audio = null
    for (const track of stream.getTracks()) track.stop()
    void context.close()
  }

  /** Listening with a stream: an analyser on it. Any failure falls back to breathing. */
  function openAudio(stream: MediaStreamLike) {
    if (!deps.createAudioContext) return
    try {
      const context = deps.createAudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = config.analyser.fftSize
      analyser.smoothingTimeConstant = config.analyser.smoothing
      context.createMediaStreamSource(stream).connect(analyser)
      audio = { context, analyser, bins: new Uint8Array(analyser.frequencyBinCount), stream }
    } catch {
      audio = null
    }
  }

  function setMode(next: OrbMode, micStream: MediaStreamLike | null = null) {
    if (disposed) return
    if (next !== 'listening' || micStream !== audio?.stream) closeAudio()
    mode = next
    if (next === 'listening' && micStream && !audio && animate && !calm) openAudio(micStream)
    if (!animate) drawStatic()
  }

  /** The target bands for this frame, from the current energy source. */
  function targetBands(t: number, dt: number): Bands {
    if (calm) return breathBands(t, config)
    if (mode === 'speaking') {
      const speaking = deps.speaking()
      const b = speech.step(dt, speaking)
      return speaking ? b : idleBands(t, config)
    }
    speech.step(dt, false)
    if (mode === 'listening') {
      if (audio) {
        audio.analyser.getByteFrequencyData(audio.bins)
        return bandEnergies(audio.bins, config)
      }
      return breathBands(t, config)
    }
    return idleBands(t, config)
  }

  /** Which energy source is in use: for tests and the trace. */
  function source(): 'speech-pattern' | 'analyser' | 'breathing' | 'idle' {
    if (calm) return 'breathing'
    if (mode === 'speaking') return 'speech-pattern'
    if (mode === 'listening') return audio ? 'analyser' : 'breathing'
    return 'idle'
  }

  function closedPath(cx: number, cy: number, radiusAt: (angle: number) => number) {
    const n = config.wobble.points
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      const r = radiusAt(a)
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a) * r
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
  }

  function setBlur(px: number) {
    if (blurSupported) ctx.filter = px > 0 ? `blur(${px}px)` : 'none'
  }

  /** Last frame's halo radii, for tests: every layer, sampled around the circle. */
  let lastHalo: { R: number; orbMax: number; min: number; max: number } | null = null

  function draw(t: number, intro: number, haloOn: boolean, trails: boolean) {
    const palette = paletteFor(mode, config)
    const cx = width * config.orb.centerX
    const cy = height * config.orb.centerY
    const R = orbRadius(width, height, mode, config) * (intro < 1 ? easeOut(intro) : 1)
    const e = level(bands)
    const factor = calm ? 0 : mode === 'listening' ? config.wobble.listeningFactor : 1

    // Background: the page colour; partly transparent for soft trails. See-through: cleared.
    if (deps.transparent && ctx.clearRect) ctx.clearRect(0, 0, width, height)
    else {
      ctx.save()
      ctx.globalAlpha = trails ? config.trailFade : 1
      ctx.fillStyle = deps.background()
      ctx.fillRect(0, 0, width, height)
      ctx.restore()
    }

    if (R < 0.5) {
      // Intro, first moment: a point.
      ctx.fillStyle = hsla(palette.hue, palette.sat, config.orb.core.light, 1)
      ctx.beginPath()
      ctx.arc(cx, cy, 1.5, 0, Math.PI * 2)
      ctx.fill()
      return
    }

    // Halo, behind the orb.
    if (haloOn) {
      const blurFactor = deps.mobile ? config.halo.mobileBlurFactor : 1
      let min = Infinity
      let max = 0
      config.halo.layers.forEach((layer, i) => {
        ctx.save()
        setBlur(layer.blur * blurFactor)
        ctx.fillStyle = hsla(palette.haloHue, palette.haloSat, palette.haloLight, haloAlpha(i, bands.treble, config))
        closedPath(cx, cy, (a) => {
          const r = haloEdge(i, R, a, t, bands, factor, true, config)
          if (r < min) min = r
          if (r > max) max = r
          return r
        })
        ctx.fill()
        ctx.restore()
      })
      lastHalo = { R, orbMax: orbMaxEdge(R, e, factor, config), min, max }
      drawWisps(cx, cy, palette)
    } else lastHalo = null

    // Particles, in the palette's colour (no additive blend: on the light page it washes them to white).
    ctx.save()
    for (const p of particles) {
      const alpha = (1 - p.age / p.life) * 0.6
      if (alpha < config.particles.minAlpha) continue
      const x = cx + Math.cos(p.angle) * p.dist
      const y = cy + Math.sin(p.angle) * p.dist
      const light = Math.min(85, palette.light + (p.dist / Math.max(R, 1)) * 12)
      ctx.fillStyle = hsla(palette.hue + (p.dist / Math.max(R, 1)) * 8, palette.sat, light, alpha)
      ctx.beginPath()
      ctx.arc(x, y, config.particles.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // Four soft layers, then the bright core. Brightness follows the slow glow.
    config.orb.layers.forEach((layer) => {
      ctx.save()
      setBlur(layer.blur)
      const r = R * layer.scale
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.2)
      g.addColorStop(0, hsla(palette.hue, palette.sat, palette.light + 18 * glow, layer.alpha))
      g.addColorStop(1, hsla(palette.hue, palette.sat, palette.light, 0))
      ctx.fillStyle = g
      closedPath(cx, cy, (a) => orbEdge(r, a, t, e, factor, config))
      ctx.fill()
      ctx.restore()
    })
    ctx.save()
    setBlur(2)
    const core = R * config.orb.core.scale * (1 + 0.15 * glow)
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, core)
    g.addColorStop(0, hsla(palette.hue, 30, config.orb.core.light, config.orb.core.alpha))
    g.addColorStop(1, hsla(palette.hue, palette.sat, palette.light + 20, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, core, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    setBlur(0)
  }

  function drawWisps(cx: number, cy: number, palette: Palette) {
    const w = config.halo.wisps
    for (const wisp of wisps) {
      const alpha = w.alpha * (1 - wisp.age / w.life)
      if (alpha < config.particles.minAlpha) continue
      ctx.fillStyle = hsla(palette.haloHue, palette.haloSat, palette.haloLight, alpha)
      ctx.beginPath()
      ctx.arc(cx + Math.cos(wisp.angle) * wisp.dist, cy + Math.sin(wisp.angle) * wisp.dist, w.size, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  function stepParticles(dt: number, t: number, R: number) {
    const c = config.particles
    const e = level(bands)
    if (!calm) {
      spawnDebt += (c.perSecondRest + (c.perSecond - c.perSecondRest) * e) * dt
      if (!burstDone) {
        spawnDebt += config.intro.burst
        burstDone = true
      }
      while (spawnDebt >= 1 && particles.length < c.cap) {
        spawnDebt -= 1
        particles.push({ angle: random() * Math.PI * 2, dist: R * 0.5, speed: c.speed + c.speedEnergy * e * random(), seed: random() * 10, age: 0, life: c.life * (0.6 + 0.8 * random()) })
      }
      spawnDebt = Math.min(spawnDebt, 1)
    }
    for (const p of particles) {
      p.age += dt
      p.angle += Math.sin(t * c.wobbleRate + p.seed) * c.wobble * dt
      p.dist += p.speed * dt * (1 + c.drift * (p.dist / Math.max(R, 1)))
    }
    particles = particles.filter((p) => p.age < p.life && (1 - p.age / p.life) * 0.6 >= c.minAlpha)
  }

  function stepWisps(dt: number, t: number, R: number) {
    const w = config.halo.wisps
    wispDebt += w.perSecond * dt
    while (wispDebt >= 1 && wisps.length < w.cap) {
      wispDebt -= 1
      wisps.push({ angle: random() * Math.PI * 2, dist: 0, age: 0 })
    }
    wispDebt = Math.min(wispDebt, 1)
    for (const wisp of wisps) {
      // Starts on the outer halo's edge and travels slowly outward along it.
      const edge = haloEdge(config.halo.layers.length - 1, R, wisp.angle, t, bands, 1, true, config)
      wisp.dist = edge + w.speed * wisp.age
      wisp.angle += 0.05 * dt
      wisp.age += dt
    }
    wisps = wisps.filter((wisp) => wisp.age < w.life)
  }

  function frame(now: number) {
    frameId = null
    if (disposed) return
    const dt = lastAt === null ? 1 / 60 : Math.min(0.1, (now - lastAt) / 1000)
    lastAt = now
    const t = (now - startedAt) / 1000
    const introMs = now - startedAt
    const intro = introProgress(introMs, config)
    bands = smoothBands(bands, targetBands(t, dt), config)
    glow += (level(bands) - glow) * config.glowRate
    const haloOn = fps.frame(now)
    const R = orbRadius(width, height, mode, config)
    if (intro >= 1) stepParticles(dt, t, R)
    if (haloOn && !calm && intro >= 1) stepWisps(dt, t, R)
    else wisps = []
    draw(t, intro, haloOn, !calm && !deps.transparent)
    frameId = deps.requestFrame(frame)
  }

  /** Reduced motion: one still frame in the current state, no loop, no particles, wisps or trails. */
  function drawStatic() {
    const t = 0
    bands = mode === 'speaking' ? { bass: 0.35, mid: 0.3, treble: 0.2 } : mode === 'listening' ? breathBands(t, config) : idleBands(t, config)
    glow = level(bands)
    particles = []
    wisps = []
    draw(t, 1, true, false)
  }

  return {
    resize,
    setMode,
    start() {
      if (disposed) return
      resize()
      if (!animate) return
      if (frameId === null) {
        lastAt = null
        fps.reset()
        frameId = deps.requestFrame(frame)
      }
    },
    /** Hidden tab: stop the loop until visible again. */
    pause() {
      if (frameId !== null) deps.cancelFrame(frameId)
      frameId = null
    },
    dispose() {
      disposed = true
      if (frameId !== null) deps.cancelFrame(frameId)
      frameId = null
      closeAudio()
      unsubscribe?.()
      particles = []
      wisps = []
    },
    // For tests.
    get running() {
      return frameId !== null
    },
    get mode() {
      return mode
    },
    get source() {
      return source()
    },
    get palette() {
      return paletteFor(mode, config)
    },
    get bands() {
      return bands
    },
    get glow() {
      return glow
    },
    get particleCount() {
      return particles.length
    },
    get wispCount() {
      return wisps.length
    },
    get haloOn() {
      return fps.haloOn
    },
    get lastHalo() {
      return lastHalo
    },
    get audioOpen() {
      return audio !== null
    },
  }
}

export type EssenceEngine = ReturnType<typeof createEssenceEngine>
