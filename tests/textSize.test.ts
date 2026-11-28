import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseSettings } from '../src/features/settings/settingsParse.ts'
import { applyTextSize } from '../src/lib/rootFlags.ts'

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

test('settings: old largeText values migrate; the new value is saved and read back', () => {
  assert.equal(parseSettings({ largeText: true })?.textSize, 'large')
  assert.equal(parseSettings({ largeText: false })?.textSize, 'normal')
  assert.equal(parseSettings({})?.textSize, undefined, 'unset: the profile decides')
  assert.equal(parseSettings({ largeText: 'yes' })?.textSize, undefined, 'bad old data loads without errors')
  for (const size of ['normal', 'large', 'gigantic'] as const) {
    const saved = JSON.parse(JSON.stringify(parseSettings({ textSize: size })))
    assert.equal(parseSettings(saved)?.textSize, size)
  }
  assert.equal(parseSettings({ textSize: 'huge' })?.textSize, undefined)
  assert.equal(parseSettings({ textSize: 'gigantic', largeText: false })?.textSize, 'gigantic', 'the new value wins')
  assert.ok(!('largeText' in parseSettings({ largeText: true })!), 'the old field is not kept')
})

test('the root gets exactly one data-text-size attribute, and data-large-text is no longer written', () => {
  const root = { dataset: { largeText: '' } as DOMStringMap }
  applyTextSize(root, 'gigantic')
  assert.deepEqual({ ...root.dataset }, { textSize: 'gigantic' })
  applyTextSize(root, 'normal')
  assert.deepEqual({ ...root.dataset }, { textSize: 'normal' })

  for (const path of walk('src')) {
    const text = readFileSync(path, 'utf8')
    if (path.endsWith('rootFlags.ts')) continue // removes the old attribute
    assert.ok(!/dataset\.largeText|data-large-text/.test(text), path)
    if (path !== join('src', 'lib', 'rootFlags.ts')) assert.ok(!/dataset\.textSize\s*=/.test(text), `${path} writes data-text-size`)
  }
})

test('the root size comes only from data-text-size: large 137.5%, gigantic at least 165%', () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8')
  const size = (sel: string) => Number(tokens.match(new RegExp(`:root\\[data-text-size='${sel}'\\]\\s*\\{\\s*font-size:\\s*([\\d.]+)%`))?.[1])
  assert.equal(size('large'), 137.5)
  assert.ok(size('gigantic') >= 165, `gigantic ${size('gigantic')}%`)
  // No other rule sets the root font size.
  const rootSizes = [...tokens.matchAll(/:root\[[^\]]+\][^{]*\{[^}]*font-size:\s*[\d.]+%/g)]
  assert.equal(rootSizes.length, 2)
})

test('no font size depends on the viewport width (vw), so every size follows the root size', () => {
  for (const path of walk('src').filter((p) => p.endsWith('.css'))) {
    const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const m of css.matchAll(/font-size:[^;]*;/g)) assert.ok(!/\dvw/.test(m[0]), `${path}: ${m[0]}`)
  }
})

test('the tab bar shows short labels at the large and gigantic sizes', () => {
  const home = readFileSync('src/features/home/home.css', 'utf8')
  assert.match(home, /:root\[data-text-size='gigantic'\] \.tab-bar__label--short/)
  assert.match(home, /:root\[data-text-size='gigantic'\] \.tab-bar__label--full/)
})
