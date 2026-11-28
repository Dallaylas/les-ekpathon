import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  BLOCKS,
  BLOCK_SWITCH,
  HIGH_CONTRAST_IMAGE_ALT,
  INITIAL,
  SIMPLIFIED_TEXT_IMAGE_DESCRIPTION,
  TEXT_SIZE_LABEL,
  TEXT_SIZE_OPTIONS,
  next,
  showsTextSize,
  skipsBlocks,
  visibleBlocks,
  type Action,
  type FlowState,
} from '../src/features/onboarding/onboardingFlow.ts'
import { SWITCHES, switchPatch, switchStates } from '../src/features/settings/settingsList.ts'
import type { AppSettings } from '../src/features/settings/settingsStore.ts'

// "Τι σας βοηθά;" (first launch) drawn as settings rows, sharing Ρυθμίσεις' switches.

const run = (...actions: Action[]) => actions.reduce<FlowState>((s, a) => next(s, a).state, INITIAL)
const base: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }
const rowsTsx = readFileSync('src/features/settings/SettingsRows.tsx', 'utf8')
const onboardingTsx = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
const profileTsx = readFileSync('src/features/profile/ProfileScreen.tsx', 'utf8')
const css = readFileSync('src/features/settings/settings.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

test('five rows, in order, with the right labels and emojis', () => {
  const state = run({ type: 'voice-no' })
  assert.equal(showsTextSize(state), true)
  const rows = [TEXT_SIZE_LABEL, ...visibleBlocks(state).map((b) => `${b.emoji ? `${b.emoji} ` : ''}${b.name}`)]
  assert.deepEqual(rows, [
    'Μέγεθος γραμμάτων',
    'Υψηλή αντίθεση',
    '🔊 Αναγνώστης οθόνης',
    '👆 Ευκολία χειρισμού',
    'Απλοποιημένο κείμενο',
  ])
  assert.ok(!BLOCKS.some((b) => /Κείμενο σε απλή μορφή/i.test(b.name)), '"Κείμενο σε απλή μορφή" is replaced')
  assert.deepEqual(TEXT_SIZE_OPTIONS.map((o) => o.label), ['Κανονικό', 'Μεγάλο', 'Τεράστιο'])
})

test('the emoji is decoration: aria-hidden, before the label', () => {
  assert.match(rowsTsx, /<span className="switch-row__emoji" aria-hidden="true">\s*\{emoji\}\s*<\/span>\s*\)\}\s*\{label\}/)
})

test('each text-size option is drawn at its own size', () => {
  const px = (id: string) => Number(css.match(new RegExp(`\\.size-option__label--${id}\\s*\\{\\s*font-size:\\s*([\\d.]+)px`))?.[1])
  // The body text (18px) at 100%, 137.5% and 175%, whatever size is on now.
  assert.equal(px('normal'), 18)
  assert.equal(px('large'), 18 * 1.375)
  assert.equal(px('gigantic'), 18 * 1.75)
  assert.match(rowsTsx, /size-option__label size-option__label--\$\{option\.id\}/)
})

test('pictures: high contrast with alt text describing the effect; simplified text with the placeholder', () => {
  const contrast = BLOCKS.find((b) => b.id === 'visibility')!
  assert.equal(contrast.image?.src, '/onboarding/high-contrast.png')
  assert.equal(contrast.image?.alt, HIGH_CONTRAST_IMAGE_ALT)
  assert.match(HIGH_CONTRAST_IMAGE_ALT, /υψηλή αντίθεση/)
  assert.match(HIGH_CONTRAST_IMAGE_ALT, /μαύρο φόντο/)
  const simple = BLOCKS.find((b) => b.id === 'easy-read')!
  assert.equal(simple.image?.src, '/onboarding/simplified-text.png')
  assert.equal(SIMPLIFIED_TEXT_IMAGE_DESCRIPTION, '[περιγραφή εικόνας]')
  assert.equal(simple.image?.caption, SIMPLIFIED_TEXT_IMAGE_DESCRIPTION)
  assert.equal(simple.image?.alt, '', 'described by the visible caption, read once')
  assert.match(rowsTsx, /<img className="switch-row__image" src=\{image\.src\} alt=\{image\.alt\}/)
})

test('the switches are the Ρυθμίσεις switches: same labels, and a toggle shows the same state on both screens', () => {
  for (const block of BLOCKS) {
    const setting = SWITCHES.find((s) => s.id === BLOCK_SWITCH[block.id])
    assert.ok(setting, block.id)
    assert.equal(setting.label, block.name, `${block.id}: same label`)
    assert.equal(setting.emoji, block.emoji, `${block.id}: same emoji`)
  }
  // Turning each on in onboarding writes the setting that Ρυθμίσεις reads.
  let settings = { ...base }
  for (const block of BLOCKS) {
    settings = { ...settings, ...switchPatch(BLOCK_SWITCH[block.id], true, settings) }
    assert.equal(switchStates(settings, { needs: {} })[BLOCK_SWITCH[block.id]], true, block.id)
  }
  assert.equal(settings.highContrast, true)
  assert.equal(settings.screenReader, true)
  assert.equal(settings.easyInteraction, true)
  assert.equal(settings.easyRead, true)
  // Both screens draw the same row component.
  assert.match(onboardingTsx, /<SwitchRow/)
  assert.match(onboardingTsx, /<TextSizeRow/)
  assert.match(onboardingTsx, /updateSettings\(switchPatch\(BLOCK_SWITCH\[block\], on/)
  assert.match(onboardingTsx, /updateSettings\(textSizePatch\(size\)\)/)
  assert.match(profileTsx, /from '\.\.\/settings\/SettingsRows'/)
})

test('"Υψηλή αντίθεση" only turns high contrast on or off', () => {
  assert.deepEqual(switchPatch('highContrast', true, base), { highContrast: true })
  assert.deepEqual(switchPatch('highContrast', false, base), { highContrast: false })
})

test('rows are whole tap targets of at least 48px, with the state in words', () => {
  assert.match(css, /\.switch-row\s*\{[^}]*min-height:\s*max\(48px/)
  assert.match(css, /\.size-option\s*\{[^}]*min-height:\s*max\(48px/)
  assert.match(rowsTsx, /<label className=\{`switch-row/)
  assert.match(rowsTsx, /\{on \? ON_TEXT : OFF_TEXT\}/)
  assert.match(rowsTsx, /export const ON_TEXT = 'Ενεργό'/)
})

test('blind users: no visual rows; "none + describe yes" still skips the screen', () => {
  const blind = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' }, { type: 'describe', yes: false })
  assert.equal(showsTextSize(blind), false)
  assert.ok(!visibleBlocks(blind).some((b) => b.id === 'visibility'))
  const describe = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' })
  assert.equal(skipsBlocks({ ...describe, describeScreen: true }), true)
  assert.deepEqual(next(describe, { type: 'describe', yes: true }).effects, ['finish'])
})

test('the dexterity level follows "Ευκολία χειρισμού" once set', async () => {
  const { dexterityLevel } = await import('../src/features/settings/settingsList.ts')
  assert.equal(dexterityLevel(base, { needs: { dexterity: 1 } }), 1, 'unset: the profile')
  assert.equal(dexterityLevel({ ...base, easyInteraction: true }, { needs: {} }), 2)
  assert.equal(dexterityLevel({ ...base, easyInteraction: true }, { needs: { dexterity: 3 } }), 3)
  assert.equal(dexterityLevel({ ...base, easyInteraction: false }, { needs: { dexterity: 2 } }), 0, 'off is off')
})
