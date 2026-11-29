import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  INTRO,
  INTRO_OPENING,
  OPENING,
  greetingToSpeak,
  introOwnsSpeech,
  noteStopped,
  playsIntro,
  resetIntroSession,
} from '../src/features/agent/intro.ts'
import { DISCLAIMER, GREETING } from '../src/features/agent/messages.ts'
import { DEFAULTS, parseSettings } from '../src/features/settings/settingsParse.ts'
import { deleteAllData } from '../src/features/settings/settingsList.ts'

// The welcome after onboarding: "Κατάλαβα, καλωσήρθατε στο Medor." then the usual greeting, once.

beforeEach(() => resetIntroSession())

const idle = { lastText: '', speaking: false, blocked: false }
const playing = { lastText: INTRO_OPENING, speaking: true, blocked: false }

test('one text: the welcome first, then the usual greeting, unchanged', () => {
  assert.equal(INTRO, 'Κατάλαβα, καλωσήρθατε στο Medor.')
  assert.equal(OPENING, `${DISCLAIMER} ${GREETING}`)
  assert.equal(INTRO_OPENING, `${INTRO} ${OPENING}`)
  // speech.ts queues a text sentence by sentence, in order: the welcome is the first chunk.
  const chunks = INTRO_OPENING.split(/(?<=[.;!;])\s+/)
  assert.equal(chunks[0], INTRO)
  assert.equal(chunks.slice(1).join(' '), OPENING)
  // Spoken as one call in finish(), not a second call beside the greeting.
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.equal(screen.match(/speaker\.speak\(INTRO_OPENING\)/g)!.length, 1)
})

test('plays after onboarding in blind and low-vision modes, once; never with voice help off', () => {
  assert.equal(playsIntro({ assistantMode: 'blind' }), true)
  assert.equal(playsIntro({ assistantMode: 'low-vision' }), true)
  assert.equal(playsIntro({ assistantMode: 'off' }), false, 'off, or "Όχι" to voice help')
  assert.equal(playsIntro({ assistantMode: 'blind', introPlayed: true }), false, 'later launches: once set, never again')
  assert.equal(playsIntro({ assistantMode: 'low-vision', introPlayed: true }), false)
})

test('finish(): spoken inside the tap, before the navigation, and the flag saved', () => {
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  const finish = screen.slice(screen.indexOf('function finish()'), screen.indexOf('\n  }\n', screen.indexOf('function finish()')))
  const speak = finish.indexOf('speaker.speak(INTRO_OPENING)')
  assert.ok(speak > finish.indexOf('speaker.stop()'), 'after the onboarding speech is stopped')
  assert.ok(speak < finish.indexOf('navigate('), 'before the navigation')
  assert.ok(speak < finish.indexOf('saveProfile('))
  assert.match(finish, /if \(playsIntro\(\{ assistantMode: state\.assistantMode, introPlayed: settingsStore\.get\(\)\.introPlayed \}\)\) \{\s*speaker\.speak\(INTRO_OPENING\)\s*updateSettings\(\{ introPlayed: true \}\)/)
  // Leaving first launch does not cut it off.
  assert.match(screen, /if \(!introOwnsSpeech\(\{[^}]*\}\)\) speaker\.stop\(\)/)
})

test('the assistant that opens (page or bubble) does not speak over it, and keeps it if blocked', () => {
  assert.equal(greetingToSpeak(idle), OPENING, 'a normal launch: the usual greeting')
  assert.equal(greetingToSpeak(playing), null, 'the welcome already says the greeting')
  const blocked = { lastText: INTRO_OPENING, speaking: false, blocked: true }
  assert.equal(introOwnsSpeech(blocked), true, '"Ενεργοποίηση φωνής" replays lastText: the welcome')
  assert.equal(greetingToSpeak(blocked), null)
  // Once it has played to the end, the next assistant greets as usual.
  assert.equal(greetingToSpeak({ ...playing, speaking: false }), OPENING)

  const hook = readFileSync('src/features/agent/useAssistantCall.ts', 'utf8')
  assert.match(hook, /const opening = greetingToSpeak\(speakerNow\(\)\)\s*if \(opening\) speaker\.speak\(opening\)/)
  assert.match(hook, /if \(!introOwnsSpeech\(speakerNow\(\)\)\) speaker\.stop\(\)/)
  // The bubble greets through the same hook, and its panel is not opened by it.
  const bubble = readFileSync('src/features/agent/AssistantBubble.tsx', 'utf8')
  assert.match(bubble, /greet: style !== 'full'/)
  assert.match(bubble, /const \[open, setOpen\] = useState\(false\)/)
})

test('"Σταμάτα" during the welcome stops it all; neither part plays again this session', () => {
  noteStopped(playing)
  assert.equal(greetingToSpeak(idle), null, 'no greeting on the next mount')
  resetIntroSession()
  noteStopped({ lastText: OPENING, speaking: true, blocked: false }) // stopping the usual greeting
  assert.equal(greetingToSpeak(idle), OPENING, 'only the welcome silences the session')
  const hook = readFileSync('src/features/agent/useAssistantCall.ts', 'utf8')
  assert.match(hook, /function stopSpeaking\(\) \{[\s\S]*?noteStopped\(speakerNow\(\)\)\s*speaker\.stop\(\)/)
})

test('settings: old data loads with the flag false; delete-all clears it, so a new onboarding plays it again', () => {
  const old = parseSettings({ cardMode: 'auto', vibrate: true, assistantMode: 'blind', describeScreen: true })!
  assert.equal(old.introPlayed ?? false, false)
  assert.equal(playsIntro(old), true)
  const played = parseSettings({ ...old, introPlayed: true })!
  assert.equal(played.introPlayed, true)
  assert.equal(parseSettings({ ...old, introPlayed: 'yes' })!.introPlayed ?? false, false, 'wrong type: false')

  // Delete-all clears the settings store; it reads its defaults again, without the flag.
  let stored: unknown = played
  const settings = { clear: () => (stored = null), get: () => (stored === null ? DEFAULTS : parseSettings(stored)!) }
  deleteAllData([settings])
  assert.equal(settings.get().introPlayed ?? false, false)
  assert.equal(playsIntro({ ...settings.get(), assistantMode: 'low-vision' }), true, 'plays again after a new onboarding')
  const profile = readFileSync('src/features/profile/ProfileScreen.tsx', 'utf8')
  assert.match(profile, /deleteAllData\(\[savedMedicinesStore, chatStore, settingsStore, profileStore\]\)/)
})

test('accessibility: the visible text is unchanged; no live region or focusable element for the welcome', () => {
  const hook = readFileSync('src/features/agent/useAssistantCall.ts', 'utf8')
  assert.match(hook, /\{ id: nextId\+\+, role: 'assistant', text: DISCLAIMER, local: true, intro: true \},\s*\{ id: nextId\+\+, role: 'assistant', text: GREETING, local: true, intro: true \}/)
  for (const file of ['src/features/onboarding/OnboardingScreen.tsx', 'src/features/agent/useAssistantCall.ts']) {
    const source = readFileSync(file, 'utf8')
    assert.ok(!/INTRO[^_]*aria-live|<[^>]*\{INTRO/.test(source), file)
  }
})
