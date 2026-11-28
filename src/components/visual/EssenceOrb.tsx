import { useEffect, useRef } from 'react'
import { speaker } from '../../lib/speech'
import { createEssenceEngine, type AudioContextLike, type Ctx2D, type EssenceEngine, type OrbMode } from './essence'
import './EssenceOrb.css'

// All visual values (colours, layers, halo, bands, smoothing, caps) are in CONFIG, essence.ts.
export { CONFIG as ESSENCE_CONFIG } from './essence'

interface EssenceOrbProps {
  mode: OrbMode
  /** A microphone stream for the listening analyser. Null: a slow breathing instead (no second microphone). */
  micStream?: MediaStream | null
}

const media = (query: string) => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches

function audioContextFactory(): (() => AudioContextLike) | undefined {
  const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as
    | (new () => AudioContext)
    | undefined
  return Ctor ? () => new Ctor() as unknown as AudioContextLike : undefined
}

/**
 * The live "speaking essence" behind the assistant: decoration only
 * (aria-hidden, never a live region); the state is always in text beside it.
 * Canvas 2D, sized to its box (device pixel ratio up to 1.5). Pauses while
 * the tab is hidden; one still frame under reduced motion.
 */
export function EssenceOrb({ mode, micStream = null }: EssenceOrbProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<EssenceEngine | null>(null)

  useEffect(() => {
    const box = boxRef.current
    const ctx = canvasRef.current?.getContext('2d')
    if (!box || !ctx) return
    const root = document.documentElement
    let background = getComputedStyle(root).getPropertyValue('--color-bg').trim() || '#f2f4ef'
    const engine = createEssenceEngine({
      ctx: ctx as unknown as Ctx2D,
      size: () => ({ width: box.clientWidth, height: box.clientHeight }),
      devicePixelRatio: window.devicePixelRatio,
      requestFrame: (cb) => window.requestAnimationFrame(cb),
      cancelFrame: (id) => window.cancelAnimationFrame(id),
      now: () => performance.now(),
      background: () => background,
      reducedMotion: media('(prefers-reduced-motion: reduce)'),
      attention: root.dataset.needAttention !== undefined,
      mobile: media('(pointer: coarse)') || window.innerWidth < 600,
      speaking: () => speaker.state.speaking,
      onBoundary: (cb) => speaker.onBoundary(cb),
      createAudioContext: audioContextFactory(),
    })
    engineRef.current = engine
    engine.start()

    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(box)
    // High contrast changes the page background: follow it.
    const colours = new MutationObserver(() => {
      background = getComputedStyle(root).getPropertyValue('--color-bg').trim() || background
      engine.resize()
    })
    colours.observe(root, { attributes: true, attributeFilter: ['data-high-contrast'] })
    const visibility = () => (document.hidden ? engine.pause() : engine.start())
    document.addEventListener('visibilitychange', visibility)

    return () => {
      document.removeEventListener('visibilitychange', visibility)
      resize.disconnect()
      colours.disconnect()
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    engineRef.current?.setMode(mode, mode === 'listening' ? micStream : null)
  }, [mode, micStream])

  return (
    <div ref={boxRef} className="essence-orb" aria-hidden="true">
      <canvas ref={canvasRef} className="essence-orb__canvas" />
    </div>
  )
}
