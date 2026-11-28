// Voice input and output in Greek, for the voice assistant and the card's
// "read aloud" button.
//
// Input:  window.SpeechRecognition / webkitSpeechRecognition, lang el-GR,
//         final results only.
// Output: speechSynthesis with a Greek voice when the device has one, rate
//         0.95. Replies are queued sentence by sentence so "next" can skip
//         ahead, "repeat" replays the last reply and "stop" silences it.
//         While the user is speaking, output is held and plays afterwards.

import { useSyncExternalStore } from 'react'

const LANG = 'el-GR'
const RATE = 0.95

// --- Support ---------------------------------------------------------------

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}
interface RecognitionErrorEvent {
  error: string
}
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionConstructor = new () => Recognition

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

// --- Input -----------------------------------------------------------------

export interface Recognizer {
  start(): void
  stop(): void
}

export interface RecognizerHandlers {
  /** The final transcript of one utterance. */
  onResult: (text: string) => void
  /** Listening ended (after a result, an error, or stop()). */
  onEnd: () => void
  /** Error code from the browser, e.g. "not-allowed", "no-speech". */
  onError: (code: string) => void
}

/** One utterance per start(): listens until the user pauses, then ends. Null when unsupported. */
export function createRecognizer(handlers: RecognizerHandlers): Recognizer | null {
  const Recognition = recognitionClass()
  if (!Recognition) return null
  let active: Recognition | null = null

  return {
    start() {
      active?.abort()
      const recognition = new Recognition()
      recognition.lang = LANG
      recognition.interimResults = false
      recognition.continuous = false
      recognition.maxAlternatives = 1
      recognition.onresult = (event) => {
        const last = event.results[event.results.length - 1]
        const text = last?.[0]?.transcript?.trim()
        if (text && last.isFinal) handlers.onResult(text)
      }
      recognition.onerror = (event) => handlers.onError(event.error)
      recognition.onend = () => {
        if (active === recognition) active = null
        handlers.onEnd()
      }
      active = recognition
      recognition.start()
    },
    stop() {
      active?.stop()
    },
  }
}

// --- Output ----------------------------------------------------------------

export interface SpeakerState {
  speaking: boolean
  /** The browser refused to speak until the user taps something (autoplay rule). */
  blocked: boolean
}

let state: SpeakerState = { speaking: false, blocked: false }
const listeners = new Set<() => void>()
function setState(patch: Partial<SpeakerState>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}

let queue: string[] = []
let position = 0
let lastText = ''
/** Bumped on every cancel, so a cancelled utterance's late onend is ignored. */
let generation = 0
/** True while the user is speaking: output waits. */
let held = false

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

function playFrom(index: number) {
  if (!speechSupport().synthesis) return
  const synth = window.speechSynthesis
  generation++
  synth.cancel()
  position = index
  if (held || position >= queue.length) {
    setState({ speaking: false })
    return
  }
  const myGeneration = generation
  const utterance = new SpeechSynthesisUtterance(queue[position])
  utterance.lang = LANG
  utterance.rate = RATE
  const voice = greekVoice()
  if (voice) utterance.voice = voice
  utterance.onstart = () => setState({ speaking: true, blocked: false })
  utterance.onend = () => {
    if (myGeneration === generation) playFrom(position + 1)
  }
  utterance.onerror = (event) => {
    if (myGeneration !== generation) return
    if (event.error === 'not-allowed') setState({ speaking: false, blocked: true })
    else if (event.error !== 'interrupted' && event.error !== 'canceled') playFrom(position + 1)
  }
  setState({ speaking: true })
  synth.speak(utterance)
}

export const speaker = {
  /** Speaks text, replacing anything being spoken. Waits if the user is speaking. */
  speak(text: string) {
    lastText = text
    queue = chunks(text)
    playFrom(0)
  },
  /** Stops speaking and drops the rest of the reply. */
  stop() {
    queue = []
    playFrom(0)
  },
  /** Speaks the last reply again from the start. */
  repeat() {
    if (lastText) speaker.speak(lastText)
  },
  /** Skips to the next sentence of the current reply. */
  next() {
    if (position < queue.length) playFrom(position + 1)
  },
  /** While true (user speaking), nothing is spoken; on release the held reply plays. */
  hold(on: boolean) {
    held = on
    if (on) {
      generation++
      if (speechSupport().synthesis) window.speechSynthesis.cancel()
      setState({ speaking: false })
    } else if (position < queue.length) {
      playFrom(position)
    }
  },
  get state(): SpeakerState {
    return state
  },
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
