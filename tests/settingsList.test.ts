import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DELETE_ALL_LABEL,
  SWITCHES,
  deleteAllData,
  rootAttributes,
  switchPatch,
  switchStates,
} from '../src/features/settings/settingsList.ts'
import type { AppSettings } from '../src/features/settings/settingsStore.ts'

const base: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }
const noNeeds = { needs: {} }

test('the screen shows exactly six switches, in order, and the delete button', () => {
  assert.deepEqual(
    SWITCHES.map((s) => s.label),
    ['Φωνητική βοήθεια', 'Μεγάλα γράμματα', 'Υψηλή αντίθεση', 'Εύκολη ανάγνωση', 'Απλή κάρτα οδηγιών', 'Δόνηση στη σάρωση'],
  )
  assert.ok(SWITCHES.every((s) => s.hint.length > 0 && !s.hint.includes('\n')), 'one-line hints')
  assert.equal(DELETE_ALL_LABEL, 'Διαγραφή όλων των δεδομένων')
})

test('each switch writes its setting, and the shown state follows at once', () => {
  let settings = { ...base }
  const flip = (id: (typeof SWITCHES)[number]['id'], on: boolean) => {
    settings = { ...settings, ...switchPatch(id, on, settings) }
    return switchStates(settings, noNeeds)[id]
  }
  assert.equal(flip('largeText', true), true)
  assert.equal(settings.largeText, true)
  assert.equal(flip('highContrast', true), true)
  assert.equal(settings.highContrast, true)
  assert.equal(flip('easyRead', true), true)
  assert.equal(settings.easyRead, true)
  assert.equal(flip('simpleCard', true), true)
  assert.equal(settings.cardMode, 'simple')
  assert.equal(flip('simpleCard', false), false)
  assert.equal(settings.cardMode, 'detailed')
  assert.equal(flip('vibrate', false), false)
  assert.equal(settings.vibrate, false)
})

test('large text on sets the largest size; off restores the base size', () => {
  const on = rootAttributes({ ...base, largeText: true }, noNeeds)
  assert.deepEqual(on, { needVision: 0, largeText: true, highContrast: false })
  const off = rootAttributes({ ...base, largeText: false }, { needs: { vision: 2 } })
  assert.deepEqual(off, { needVision: 0, largeText: false, highContrast: false }, 'base size, even with a vision need')
  // Never touched: the profile applies as before.
  assert.deepEqual(rootAttributes(base, { needs: { vision: 2 } }), { needVision: 2, largeText: false, highContrast: false })
  assert.deepEqual(rootAttributes({ ...base, assistantMode: 'blind' }, { needs: { vision: 3 } }).needVision, 0, 'no scale in blind mode')
})

test('high contrast is its own switch', () => {
  assert.deepEqual(rootAttributes({ ...base, highContrast: true }, noNeeds), { needVision: 0, largeText: false, highContrast: true })
  // An unset switch keeps what the profile gave: vision 3 had large text and contrast.
  assert.deepEqual(rootAttributes({ ...base, highContrast: false }, { needs: { vision: 3 } }), {
    needVision: 0,
    largeText: true,
    highContrast: false,
  })
})

test('voice help off sets assistantMode to off and keeps the first-launch sight answer; on restores it', () => {
  const blind: AppSettings = { ...base, assistantMode: 'blind', voiceMode: 'blind' }
  const off = { ...blind, ...switchPatch('voice', false, blind) }
  assert.equal(off.assistantMode, 'off')
  assert.equal(off.voiceMode, 'blind', 'sight answer unchanged')
  assert.equal(switchStates(off, noNeeds).voice, false)
  const on = { ...off, ...switchPatch('voice', true, off) }
  assert.equal(on.assistantMode, 'blind')
  // Said "no" at first launch: on gives the floating button.
  assert.equal(switchPatch('voice', true, base).assistantMode, 'low-vision')
})

test('unset switches show what the profile does today', () => {
  const states = switchStates(base, { needs: { vision: 3, comprehension: 2 } })
  assert.equal(states.largeText, true)
  assert.equal(states.highContrast, true)
  assert.equal(states.simpleCard, true)
  assert.equal(states.easyRead, false)
  assert.equal(states.voice, false)
})

test('delete-all clears every store', () => {
  const cleared: string[] = []
  const store = (name: string) => ({ clear: () => cleared.push(name) })
  deleteAllData([store('medicines'), store('chats'), store('settings'), store('profile')])
  assert.deepEqual(cleared, ['medicines', 'chats', 'settings', 'profile'])
})
