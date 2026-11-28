import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DELETE_ALL_LABEL,
  SETTINGS_ORDER,
  SWITCHES,
  TEXT_SIZES,
  TEXT_SIZE_ROW,
  textSizePatch,
  textSizeState,
  deleteAllData,
  rootAttributes,
  switchPatch,
  switchStates,
} from '../src/features/settings/settingsList.ts'
import type { AppSettings } from '../src/features/settings/settingsStore.ts'

const base: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }
const noNeeds = { needs: {} }

test('the screen shows nine rows, in order (eight switches and the three-step text size), and the delete button', () => {
  const label = (id: string) => (id === 'textSize' ? TEXT_SIZE_ROW.label : SWITCHES.find((s) => s.id === id)!.label)
  assert.deepEqual(
    SETTINGS_ORDER.map(label),
    [
      'Φωνητική βοήθεια',
      'Φωνητικός έλεγχος παντού',
      'Μέγεθος γραμμάτων',
      'Υψηλή αντίθεση',
      'Αναγνώστης οθόνης',
      'Ευκολία χειρισμού',
      'Απλοποιημένο κείμενο',
      'Απλή κάρτα οδηγιών',
      'Δόνηση στη σάρωση',
    ],
  )
  assert.deepEqual(TEXT_SIZES.map((o) => o.label), ['Κανονικό', 'Μεγάλο', 'Τεράστιο'])
  assert.ok(SWITCHES.every((s) => s.hint.length > 0 && !s.hint.includes('\n')), 'one-line hints')
  assert.equal(DELETE_ALL_LABEL, 'Διαγραφή όλων των δεδομένων')
})

test('each switch writes its setting, and the shown state follows at once', () => {
  let settings = { ...base }
  const flip = (id: (typeof SWITCHES)[number]['id'], on: boolean) => {
    settings = { ...settings, ...switchPatch(id, on, settings) }
    return switchStates(settings, noNeeds)[id]
  }
  settings = { ...settings, ...textSizePatch('gigantic') }
  assert.equal(textSizeState(settings, noNeeds), 'gigantic')
  settings = { ...settings, highContrast: true, readerView: 'enhanced-visibility' }
  assert.equal(flip('easyRead', true), true)
  assert.equal(settings.easyRead, true)
  // "Υψηλή αντίθεση" is its own switch (first launch and Ρυθμίσεις): easy reading leaves it as it is.
  assert.equal(settings.highContrast, true)
  assert.equal(flip('highContrast', false), false)
  assert.equal(settings.highContrast, false)
  assert.equal(flip('simpleCard', true), true)
  assert.equal(settings.cardMode, 'simple')
  assert.equal(flip('simpleCard', false), false)
  assert.equal(settings.cardMode, 'detailed')
  assert.equal(flip('vibrate', false), false)
  assert.equal(settings.vibrate, false)
})

test('text size: an explicit choice wins; unset follows the profile (vision 2: large, 3: gigantic)', () => {
  assert.equal(textSizeState(base, noNeeds), 'normal')
  assert.equal(textSizeState(base, { needs: { vision: 1 } }), 'normal')
  assert.equal(textSizeState(base, { needs: { vision: 2 } }), 'large')
  assert.equal(textSizeState(base, { needs: { vision: 3 } }), 'gigantic')
  assert.equal(textSizeState({ ...base, textSize: 'normal' }, { needs: { vision: 3 } }), 'normal', 'explicit choice wins')
  assert.equal(textSizeState({ ...base, textSize: 'gigantic' }, noNeeds), 'gigantic')
  assert.equal(textSizeState({ ...base, assistantMode: 'blind' }, { needs: { vision: 3 } }), 'normal', 'blind: base size as before')

  assert.deepEqual(rootAttributes({ ...base, textSize: 'large' }, noNeeds), { needVision: 0, textSize: 'large', highContrast: false })
  assert.deepEqual(rootAttributes(base, { needs: { vision: 2 } }), { needVision: 2, textSize: 'large', highContrast: false })
  assert.deepEqual(rootAttributes({ ...base, textSize: 'normal' }, { needs: { vision: 3 } }).textSize, 'normal')
})

test('stored contrast preferences are applied independently of text size', () => {
  assert.deepEqual(rootAttributes({ ...base, highContrast: true }, noNeeds), { needVision: 0, textSize: 'normal', highContrast: true })
  // Unset text size keeps the profile's suggestion: vision 3 is gigantic.
  assert.deepEqual(rootAttributes({ ...base, highContrast: false }, { needs: { vision: 3 } }), {
    needVision: 0,
    textSize: 'gigantic',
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
  assert.equal(textSizeState(base, { needs: { vision: 3, comprehension: 2 } }), 'gigantic')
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
