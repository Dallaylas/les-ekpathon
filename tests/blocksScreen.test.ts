import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  BLOCKS,
  BLOCK_SWITCH,
  INITIAL,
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

test('five rows, in order, with the right labels and no emojis', () => {
  const state = run({ type: 'voice-no' })
  assert.equal(showsTextSize(state), true)
  const rows = [TEXT_SIZE_LABEL, ...visibleBlocks(state).map((b) => `${b.emoji ? `${b.emoji} ` : ''}${b.name}`)]
  assert.deepEqual(rows, [
    'Μέγεθος γραμμάτων',
    'Υψηλή αντίθεση',
    'Αναγνώστης οθόνης',
    'Ευκολία χειρισμού',
    'Απλοποιημένο κείμενο',
  ])
  assert.ok(!BLOCKS.some((b) => /Κείμενο σε απλή μορφή/i.test(b.name)), '"Κείμενο σε απλή μορφή" is replaced')
  assert.deepEqual(TEXT_SIZE_OPTIONS.map((o) => o.label), ['Κανονικό', 'Μεγάλο', 'Τεράστιο'])
  // The 🔊 and 👆 emojis are gone from both rows, here and in Ρυθμίσεις; the hints are unchanged.
  for (const block of BLOCKS) assert.equal(block.emoji, undefined, block.id)
  for (const setting of SWITCHES) assert.equal(setting.emoji, undefined, setting.id)
  for (const file of ['src/features/onboarding/onboardingFlow.ts', 'src/features/settings/settingsList.ts']) {
    assert.ok(!/🔊|👆/u.test(readFileSync(file, 'utf8')), file)
  }
  assert.equal(BLOCKS.find((b) => b.id === 'audio')!.text, 'Οι οδηγίες διαβάζονται φωναχτά.')
  assert.equal(BLOCKS.find((b) => b.id === 'interaction')!.text, 'Μεγαλύτερα κουμπιά και περισσότερος χώρος ανάμεσά τους.')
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

test('pictures: high contrast and simplified text, from public/, with no description', () => {
  const contrast = BLOCKS.find((b) => b.id === 'visibility')!
  const simple = BLOCKS.find((b) => b.id === 'easy-read')!
  assert.equal(contrast.image?.src, '/anitheshimage.jpg')
  assert.equal(simple.image?.src, '/aplopoihshimage.jpg')
  for (const block of [contrast, simple]) {
    assert.ok(existsSync(`public${block.image!.src}`), block.image!.src)
    assert.equal(block.image?.alt, '', 'no description')
    assert.equal(block.image?.caption, undefined, 'no caption')
  }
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
  // The rows are Spilios' row-button: at least 4.75rem (76px) tall, never under the profile's target.
  const rowCss = readFileSync('src/components/ui/rowButton.css', 'utf8')
  assert.match(rowCss, /\.row-button\s*\{[^}]*min-height:\s*max\(4\.75rem, var\(--target-min\)\)/)
  assert.match(css, /\.size-option\s*\{[^}]*min-height:\s*max\(48px/)
  assert.match(rowsTsx, /<label className=\{`row-button switch-row/)
  assert.match(rowsTsx, /\{on \? ON_TEXT : OFF_TEXT\}/)
  assert.match(rowsTsx, /export const ON_TEXT = 'Ενεργό'/)
})

test('blind users: no visual rows; "Ναι" + "Δεν βλέπω καθόλου" never shows the screen', () => {
  const blind: FlowState = { ...INITIAL, step: 'blocks', voice: true, assistantMode: 'blind', sightVision: 3 }
  assert.equal(showsTextSize(blind), false)
  assert.ok(!visibleBlocks(blind).some((b) => b.id === 'visibility'))
  assert.equal(skipsBlocks({ ...blind, describeScreen: true }), true)
  const shortcut = run({ type: 'voice-yes' }, { type: 'sight', sight: 'none' })
  assert.notEqual(shortcut.step, 'blocks')
  assert.deepEqual(next(next(INITIAL, { type: 'voice-yes' }).state, { type: 'sight', sight: 'none' }).effects, ['finish'])
})

test('the dexterity level follows "Ευκολία χειρισμού" once set', async () => {
  const { dexterityLevel } = await import('../src/features/settings/settingsList.ts')
  assert.equal(dexterityLevel(base, { needs: { dexterity: 1 } }), 1, 'unset: the profile')
  assert.equal(dexterityLevel({ ...base, easyInteraction: true }, { needs: {} }), 2)
  assert.equal(dexterityLevel({ ...base, easyInteraction: true }, { needs: { dexterity: 3 } }), 3)
  assert.equal(dexterityLevel({ ...base, easyInteraction: false }, { needs: { dexterity: 2 } }), 0, 'off is off')
})
