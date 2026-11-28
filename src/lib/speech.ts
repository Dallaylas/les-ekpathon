// Voice input and output in Greek, for the voice assistant and the card's
// "read aloud" button.
//
// Input:  window.SpeechRecognition / webkitSpeechRecognition, lang el-GR.
//         createCallListener: always open, like a call; an utterance ends
//         after a pause, and partial results allow cutting a reply off.
// Output: speechSynthesis with a Greek voice when the device has one, rate
//         0.95. Replies are queued sentence by sentence so "next" can skip
//         ahead, "repeat" replays the last reply and "stop" silences it.

import { useSyncExternalStore } from 'react'
import {
  createCallListenerWith,
  type CallListener,
  type CallListenerHandlers,
  type RecognitionConstructor,
} from './callListener.ts'
import { trace } from './debugTrace.ts'

export type { CallListener, CallListenerHandlers, ListenerState } from './callListener.ts'
export { onceListener } from './callListener.ts'
export { CALL_SILENCE_MS } from './callListener.ts'

const LANG = 'el-GR'
const RATE = 0.95

// --- Support ---------------------------------------------------------------


function recognitionClass(): RecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechSupport() {
  return {
    recognition: typeof window !== 'undefined' && recognitionClass() !== null,
    synthesis: typeof window !== 'undefined' && 'speechSynthesis' in window,
  }
}

// --- Call mode: an always-open microphone (see callListener.ts) -------------

/**
 * Like a phone call: listens continuously, sends an utterance after a pause,
 * reports partial speech so a reply can be cut off, and recovers on its own.
 * Null when speech recognition is unsupported.
 */
export function createCallListener(
  handlers: CallListenerHandlers,
  { traceContext }: { traceContext?: () => unknown } = {},
): CallListener | null {
  const Recognition = recognitionClass()
  return Recognition
    ? createCallListenerWith(Recognition, handlers, {
        lang: LANG,
        trace: trace.enabled ? trace.record : undefined,
        traceContext,
      })
    : null
}

/** The device's speech synthesizer, for the idle check before the microphone starts. */
export function speechSynth(): SpeechSynthesis | null {
  return speechSupport().synthesis ? window.speechSynthesis : null
}

// --- Output ----------------------------------------------------------------

export interface SpeakerState {
  speaking: boolean
  /** The card is using speech, or its full-screen reader is active. */
  readingCard: boolean
  /** The browser refused to speak until the user taps something (autoplay rule). */
  blocked: boolean
}

let state: SpeakerState = { speaking: false, blocked: false, readingCard: false }
const listeners = new Set<() => void>()
let readerOpen = false
let cardPlayback = false
let lastSpokeAt = -Infinity
function setState(patch: Partial<SpeakerState>) {
  if (state.speaking && patch.speaking === false) lastSpokeAt = performance.now()
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}

let queue: string[] = []
let position = 0
let lastText = ''
/** Bumped on every cancel, so a cancelled utterance's late onend is ignored. */
let generation = 0

function greekVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => v.lang === LANG) ?? voices.find((v) => v.lang.toLowerCase().startsWith('el')) ?? null
}

/** Speech chunks: sentences, so "next" moves one sentence on. */
function chunks(text: string): string[] {
  return text
    .split(/(?<=[.;!;])\s+/) // ;: Greek question mark
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Callbacks for one speak() call: it really started, finished to the end, or was blocked by the browser. */
export interface SpeakEvents {
  onStart?: () => void
  onEnd?: () => void
  onBlocked?: () => void
}
/** Word boundaries of the speech, for the assistant's essence orb (where the browser reports them). */
const boundaryListeners = new Set<() => void>()

/** The events of the reply being spoken; dropped when it is replaced or stopped. */
let events: SpeakEvents | null = null
let eventsStarted = false

function playFrom(index: number) {
  if (!speechSupport().synthesis) return
  const synth = window.speechSynthesis
  generation++
  synth.cancel()
  position = index
  if (position >= queue.length) {
    const finished = queue.length > 0 ? events : null
    if (queue.length > 0) trace.record('speech: end')
    events = null
    cardPlayback = false
    setState({ speaking: false, readingCard: readerOpen })
    finished?.onEnd?.()
    return
  }
  const myGeneration = generation
  const utterance = new SpeechSynthesisUtterance(queue[position])
  utterance.lang = LANG
  utterance.rate = RATE
  const voice = greekVoice()
  if (voice) utterance.voice = voice
  utterance.onstart = () => {
    setState({ speaking: true, blocked: false })
    if (myGeneration === generation && events && !eventsStarted) {
      eventsStarted = true
      events.onStart?.()
    }
  }
  utterance.onend = () => {
    if (myGeneration === generation) playFrom(position + 1)
  }
  utterance.onboundary = (event) => {
    if (myGeneration === generation && (!event.name || event.name === 'word')) boundaryListeners.forEach((listener) => listener())
  }
  utterance.onerror = (event) => {
    if (myGeneration !== generation) return
    trace.record('speech: error', event.error)
    if (event.error === 'not-allowed') {
      trace.record('speech: blocked')
      cardPlayback = false
      setState({ speaking: false, blocked: true, readingCard: readerOpen })
      const blocked = events
      events = null
      blocked?.onBlocked?.()
    }
    else if (event.error !== 'interrupted' && event.error !== 'canceled') playFrom(position + 1)
  }
  setState({ speaking: true, readingCard: readerOpen || cardPlayback })
  synth.speak(utterance)
}

export const speaker = {
  /**
   * Speaks text, replacing anything being spoken. The second argument is
   * either 'card' (the guidance card reading aloud) or start/end/blocked events.
   */
  speak(text: string, option?: 'card' | SpeakEvents) {
    trace.record('speech: speak', text.slice(0, 40))
    cardPlayback = option === 'card'
    lastText = text
    queue = chunks(text)
    events = typeof option === 'object' ? option : null
    eventsStarted = false
    playFrom(0)
  },
  /** Stops speaking and drops the rest of the reply. */
  stop() {
    queue = []
    events = null
    playFrom(0)
  },
  /**
   * Call inside a tap or key press. The tap itself is the user gesture that
   * allows speech; this only resumes a paused synthesizer. It speaks nothing:
   * a silent utterance here kept the speech engine busy and the microphone
   * from starting on first launch.
   */
  unlock() {
    if (!speechSupport().synthesis) return
    trace.record('speech: unlock', 'resume() only, no utterance')
    window.speechSynthesis.resume?.()
  },
  /** Speaks the last reply again from the start. */
  repeat() {
    if (lastText) speaker.speak(lastText)
  },
  /** Skips to the next sentence of the current reply. */
  next() {
    if (position < queue.length) playFrom(position + 1)
  },
  get state(): SpeakerState {
    return state
  },
  /** Calls back at each spoken word boundary (not every browser reports them). Returns an unsubscribe. */
  onBoundary(listener: () => void): () => void {
    boundaryListeners.add(listener)
    return () => boundaryListeners.delete(listener)
  },
  /** The reply spoken last (or being spoken): used to tell the assistant's own voice from the user's. */
  get lastText(): string {
    return lastText
  },
  /** Time (ms, performance.now) speech last stopped or is still going: now while speaking. */
  get lastSpokeAt(): number {
    return state.speaking ? performance.now() : lastSpokeAt
  },
}

/** Pause the assistant microphone while the full-screen leaflet reader is open. */
export function openCardReader() {
  readerOpen = true
  speaker.stop()
  setState({ readingCard: true })
  return () => {
    readerOpen = false
    setState({ readingCard: cardPlayback })
  }
}

// Voices load asynchronously on some browsers; reading them once warms the list.
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices())
}

/** React hook: whether the speaker is talking, or blocked until a tap. */
export function useSpeakerState(): SpeakerState {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => state,
    () => state,
  )
}
