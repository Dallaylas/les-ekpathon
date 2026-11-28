import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contrastValue, readerViewPatch, rootAttributes } from '../src/features/settings/settingsList.ts'
import type { AppSettings } from '../src/features/settings/settingsStore.ts'
import { applyHighContrastToDocument, isHighContrastActive } from '../src/lib/highContrast.ts'
import { applyTextSize } from '../src/lib/rootFlags.ts'

const base: AppSettings = { cardMode: 'auto', vibrate: true, assistantMode: 'off', describeScreen: false }
const vision3 = { needs: { vision: 3 as const } }
const none = { needs: {} }

/** A fake <html> for the single writer. */
function fakeDocument() {
  const attrs = new Map<string, string>()
  const classes = new Set<string>()
  const root = {
    dataset: {} as DOMStringMap,
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    removeAttribute: (name: string) => attrs.delete(name),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
  }
  ;(globalThis as Record<string, unknown>).document = { documentElement: root }
  return { root, attrs, classes }
}
afterEach(() => {
  delete (globalThis as Record<string, unknown>).document
})

test('an explicit "off" wins over a vision-3 profile', () => {
  const off = { ...base, highContrast: false }
  assert.equal(rootAttributes(off, vision3).highContrast, false)
  assert.equal(rootAttributes(off, vision3).needVision, 0, 'no vision-3 contrast through the profile either')
  assert.equal(contrastValue(off, vision3, null), false)
  // Unset: the profile's suggestion, as before.
  assert.equal(contrastValue(base, vision3, null), true)
  assert.equal(contrastValue({ ...base, highContrast: true }, none, null), true)
})

test('the instructions view can turn contrast on unless a saved preference takes precedence', () => {
  assert.equal(contrastValue(base, none, 'enhanced-visibility'), true)
  assert.equal(contrastValue({ ...base, highContrast: false }, none, 'enhanced-visibility'), false)
  assert.equal(contrastValue({ ...base, highContrast: false }, vision3, 'enhanced-visibility'), false)
  assert.equal(contrastValue({ ...base, highContrast: true }, none, 'easy-read'), true)
})

test('opening a medicine in the enhanced-visibility view with contrast explicitly off adds no data-high-contrast', () => {
  const { attrs, classes } = fakeDocument()
  applyHighContrastToDocument(contrastValue({ ...base, highContrast: false }, none, 'enhanced-visibility'))
  assert.equal(attrs.has('data-high-contrast'), false)
  assert.equal(classes.has('hc-enabled'), false)
  assert.equal(isHighContrastActive(), false)
})

test('choosing a viewing mode controls global contrast until it is reset to automatic', () => {
  const selected = { ...base, highContrast: false, ...readerViewPatch('enhanced-visibility') }
  assert.equal(selected.readerView, 'enhanced-visibility')
  assert.equal(contrastValue(selected, none, null), true)
  const easyRead = { ...selected, ...readerViewPatch('easy-read') }
  assert.equal(contrastValue(easyRead, vision3, null), false)
  const automatic = { ...easyRead, ...readerViewPatch() }
  assert.equal(automatic.readerView, undefined)
  assert.equal(contrastValue(automatic, none, null), false)
  assert.equal(contrastValue(automatic, vision3, null), true)
})

test('changing the text size while high contrast is on leaves data-high-contrast set', () => {
  const { root, attrs } = fakeDocument()
  applyHighContrastToDocument(contrastValue({ ...base, highContrast: true }, none, null))
  assert.equal(attrs.get('data-high-contrast'), 'true')
  applyTextSize(root, 'gigantic')
  applyTextSize(root, 'normal')
  applyTextSize(root, 'large')
  assert.equal(attrs.get('data-high-contrast'), 'true')
  assert.equal(root.dataset.textSize, 'large')
})

test('one writer: only highContrast.ts sets data-high-contrast; the profile hook no longer does', () => {
  const profileStore = readFileSync('src/features/profile/profileStore.ts', 'utf8')
  assert.ok(!/highContrast/.test(profileStore.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
  const writers = ['src/App.tsx', 'src/lib/rootFlags.ts', 'src/features/profile/profileStore.ts', 'src/features/myMedicines/MedicineDetailScreen.tsx']
    .map((path) => [path, readFileSync(path, 'utf8')] as const)
    .filter(([, text]) => /dataset\.highContrast|data-high-contrast['"]?\s*,/.test(text))
  assert.deepEqual(writers.map(([path]) => path), [])
  // App applies it from one effect, with one computed value.
  const app = readFileSync('src/App.tsx', 'utf8')
  assert.equal(app.match(/applyHighContrastToDocument\(highContrast\)/g)?.length, 1)
})
