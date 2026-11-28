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

// --- Call mode: an always-open microphone -----------------------------------

export interface CallListener {
  /** Opens the microphone and keeps it open (restarting when the browser ends a session). */
  start(): void
  /** Closes the microphone; a half-heard utterance is dropped. */
  stop(): void
}

export interface CallListenerHandlers {
  /** Partial transcript of the utterance in progress (fires often). Use it to stop speech on barge-in. */
  onInterim: (text: string) => void
  /** The whole utterance, once the user has been silent for `silenceMs`. */
  onUtterance: (text: string) => void
  /** Error code from the browser, e.g. "not-allowed". After "not-allowed" the listener stops. */
  onError: (code: string) => void
}

/** Pause after the last word before an utterance counts as finished. */
export const CALL_SILENCE_MS = 1300

/**
 * Like a phone call: listens continuously, sends an utterance after a pause,
 * and reports partial speech as it comes so a reply can be cut off when the
 * user starts talking. Null when speech recognition is unsupported.
 */
export function createCallListener(
  handlers: CallListenerHandlers,
  silenceMs = CALL_SILENCE_MS,
): CallListener | null {
  const Supported = recognitionClass()
  if (!Supported) return null
  const Recognition: RecognitionConstructor = Supported
  let wanted = false
  let active: Recognition | null = null
  /** Results of the current browser session already sent as utterances. */
  let consumed = 0
  let text = ''
  let silenceTimer: number | undefined
  let restartTimer: number | undefined

  function flush() {
    window.clearTimeout(silenceTimer)
    const utterance = text.trim()
    text = ''
    if (utterance) handlers.onUtterance(utterance)
  }

  function open() {
    if (!wanted) return
    const recognition = new Recognition()
    recognition.lang = LANG
    recognition.interimResults = true
    recognition.continuous = true
    recognition.maxAlternatives = 1
    consumed = 0
    text = ''
    recognition.onresult = (event) => {
      if (active !== recognition) return
      const parts: string[] = []
      for (let i = consumed; i < event.results.length; i++) parts.push(event.results[i]?.[0]?.transcript ?? '')
      text = parts.join(' ').replace(/\s+/g, ' ').trim()
      if (!text) return
      handlers.onInterim(text)
      window.clearTimeout(silenceTimer)
      silenceTimer = window.setTimeout(() => {
        if (active !== recognition) return
        // Results so far belong to this utterance, even if the browser later finalizes them.
        consumed = event.results.length
        flush()
      }, silenceMs)
    }
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed' || event.error === 'audio-capture') {
        wanted = false
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') handlers.onError(event.error)
    }
    recognition.onend = () => {
      if (active !== recognition) return
      active = null
      flush() // the browser ended the session mid-utterance: send what was heard
      // Browsers end continuous sessions after a while: reopen while the call is on.
      if (wanted) restartTimer = window.setTimeout(open, 250)
    }
    active = recognition
    try {
      recognition.start()
    } catch {
      active = null
      if (wanted) restartTimer = window.setTimeout(open, 1000)
    }
  }

  return {
    start() {
      if (wanted) return
      wanted = true
      open()
    },
    stop() {
      wanted = false
      window.clearTimeout(silenceTimer)
      window.clearTimeout(restartTimer)
      text = ''
      const recognition = active
      active = null
      recognition?.abort()
    },
  }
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

function playFrom(index: number) {
  if (!speechSupport().synthesis) return
  const synth = window.speechSynthesis
  generation++
  synth.cancel()
  position = index
  if (position >= queue.length) {
    cardPlayback = false
    setState({ speaking: false, readingCard: readerOpen })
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
    if (event.error === 'not-allowed') {
      cardPlayback = false
      setState({ speaking: false, blocked: true, readingCard: readerOpen })
    }
    else if (event.error !== 'interrupted' && event.error !== 'canceled') playFrom(position + 1)
  }
  setState({ speaking: true, readingCard: readerOpen || cardPlayback })
  synth.speak(utterance)
}

export const speaker = {
  /** Speaks text, replacing anything being spoken. */
  speak(text: string, source?: 'card') {
    cardPlayback = source === 'card'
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
  get state(): SpeakerState {
    return state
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
