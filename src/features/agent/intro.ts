// The welcome after first launch: when onboarding finishes with the voice
// help on (blind or low-vision), the assistant says INTRO and then its usual
// greeting, once. It is spoken in finish()'s tap (the browser's tap rule) as a
// single speech call, so the chunks queue in order; the assistant that then
// mounts (the page or the bubble) sees it playing and does not speak its own
// greeting over it. Pure module (explicit .ts imports) so node:test can run it.

import { DISCLAIMER, GREETING } from './messages.ts'

/** The welcome, said once after onboarding. "Medor" as written. */
export const INTRO = 'Κατάλαβα, καλωσήρθατε στο Medor.'
/** The usual greeting, spoken when an assistant opens. */
export const OPENING = `${DISCLAIMER} ${GREETING}`
/** The one text spoken after onboarding: the welcome first, then the usual greeting, unchanged. */
export const INTRO_OPENING = `${INTRO} ${OPENING}`

/** Whether finishing onboarding with these settings plays the welcome: voice help on, and not played before. */
export function playsIntro(settings: { assistantMode: string; introPlayed?: boolean }): boolean {
  return (settings.assistantMode === 'blind' || settings.assistantMode === 'low-vision') && settings.introPlayed !== true
}

/** What the speaker is doing now (speech.ts): the text spoken last and its state. */
export interface SpeakerNow {
  lastText: string
  speaking: boolean
  /** Refused until a tap: the "Ενεργοποίηση φωνής" button replays lastText. */
  blocked: boolean
}

/** The welcome is playing, or waiting for the "Ενεργοποίηση φωνής" tap: nothing may speak over it or stop it. */
export function introOwnsSpeech(now: SpeakerNow): boolean {
  return now.lastText === INTRO_OPENING && (now.speaking || now.blocked)
}

/** "Σταμάτα" while the welcome plays: neither it nor the greeting is spoken again in this session. */
let stoppedThisSession = false

/** Called when the user stops speech: if the welcome was playing, the session stays quiet. */
export function noteStopped(now: SpeakerNow): void {
  if (now.lastText === INTRO_OPENING && now.speaking) stoppedThisSession = true
}

/** What an assistant says when it opens: the greeting, or nothing while the welcome plays or after it was stopped. */
export function greetingToSpeak(now: SpeakerNow): string | null {
  if (stoppedThisSession || introOwnsSpeech(now)) return null
  return OPENING
}

/** For tests: a new session. */
export function resetIntroSession(): void {
  stoppedThisSession = false
}
