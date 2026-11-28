import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Gigantic text ("Τεράστιο", root 175%): spacing shrinks with rem tokens,
// words never split inside, and the Home header is short.

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const clean = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const tokens = clean(readFileSync('src/styles/tokens.css', 'utf8'))
const layout = clean(readFileSync('src/components/layout/layout.css', 'utf8'))
const home = clean(readFileSync('src/features/home/home.css', 'utf8'))
const dosage = clean(readFileSync('src/features/medication/dosage.css', 'utf8'))

/** The body of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = css.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`))
  assert.ok(m, `no rule ${selector}`)
  return m[1]
}

/** --space-N in rem, from a rule body. */
function spaces(body: string): Record<string, number> {
  return Object.fromEntries([...body.matchAll(/--space-(\d):\s*([\d.]+)rem/g)].map(([, n, v]) => [n, Number(v)]))
}

const ROOT_PX = 16
const GIGANTIC = 1.75
const normalSpace = spaces(rule(tokens, ':root'))
const giganticSpace = spaces(rule(tokens, ":root[data-text-size='gigantic']"))

test('no stylesheet lets a word split anywhere (that put "Δοσολογία" on three lines)', () => {
  for (const path of walk('src').filter((p) => p.endsWith('.css'))) {
    const css = clean(readFileSync(path, 'utf8'))
    assert.ok(!/overflow-wrap:\s*anywhere/.test(css), path)
    assert.ok(!/word-break:\s*break-all/.test(css), path)
  }
  const base = clean(readFileSync('src/styles/base.css', 'utf8'))
  assert.match(base, /:root\[data-text-size='gigantic'\] body\s*\{[^}]*overflow-wrap:\s*break-word/)
})

test('gigantic spacing is rem and scales down with the text', () => {
  for (const n of ['1', '2', '3', '4', '5', '6', '7']) {
    assert.ok(giganticSpace[n] > 0, `--space-${n} is set in rem`)
    assert.ok(giganticSpace[n] < normalSpace[n], `--space-${n}: ${giganticSpace[n]} < ${normalSpace[n]}`)
    // On screen it stays near the normal size: within 25% of normal px.
    const ratio = (giganticSpace[n] * GIGANTIC) / normalSpace[n]
    assert.ok(ratio > 0.75 && ratio < 1.25, `--space-${n} on screen ×${ratio.toFixed(2)}`)
  }
})

test('the Home header is shorter in gigantic mode than before', () => {
  const before = { paddingTop: normalSpace['2'], paddingBottom: normalSpace['5'], minHeight: 4.5 } // the normal rule, at 175%
  const normal = rule(layout, '.wave-header')
  assert.match(normal, /padding:\s*calc\(var\(--space-2\) \+ var\(--safe-top\)\) var\(--space-3\) var\(--space-5\)/)
  assert.match(normal, /min-height:\s*4\.5rem/)

  const gig = rule(layout, ":root[data-text-size='gigantic'] .wave-header")
  assert.match(gig, /min-height:\s*0/)
  const pad = gig.match(/padding:\s*calc\(var\(--space-(\d)\) \+ var\(--safe-top\)\) var\(--space-\d\) var\(--space-(\d)\)/)
  assert.ok(pad, 'padding uses the spacing tokens')
  const topPx = giganticSpace[pad[1]] * ROOT_PX * GIGANTIC
  const bottomPx = giganticSpace[pad[2]] * ROOT_PX * GIGANTIC
  assert.ok(topPx < before.paddingTop * ROOT_PX * GIGANTIC, `top ${topPx}px`)
  assert.ok(bottomPx < before.paddingBottom * ROOT_PX * GIGANTIC, `bottom ${bottomPx}px`)
  assert.ok(topPx <= 8, `top padding ${topPx.toFixed(1)}px`)
})

test('the Home title and the Profile button share one row at 320px and 390px', () => {
  const title = rule(layout, ":root[data-text-size='gigantic'] .wave-header__brand")
  assert.match(title, /flex:\s*1 1 0/, 'no 10rem basis that pushes Profile to a second row')
  const profile = rule(home, ":root[data-text-size='gigantic'] .home-profile")
  const profileRem = Number(profile.match(/min-width:\s*max\(48px,\s*([\d.]+)rem\)/)?.[1])
  const profilePx = Math.max(48, profileRem * ROOT_PX * GIGANTIC)
  // The longest word of the Home brand "ClearMed ICF" at the title size (1em of the 1.125rem body),
  // about 0.6em per letter, plus its 1.5rem logo.
  const titlePx = 1 * 1.125 * ROOT_PX * GIGANTIC
  const longestWord = 'ClearMed'.length * 0.6 * titlePx + 1.5 * ROOT_PX * GIGANTIC
  for (const width of [320, 390]) {
    const inner = width - 2 * giganticSpace['3'] * ROOT_PX * GIGANTIC - giganticSpace['1'] * ROOT_PX * GIGANTIC
    assert.ok(longestWord + profilePx <= inner, `${width}px: ${Math.round(longestWord + profilePx)} ≤ ${Math.round(inner)}`)
  }
})

test('the Δοσολογία handle sizes to its words, and label/value rows wrap', () => {
  const handle = rule(dosage, '.dosage-handle')
  assert.match(handle, /width:\s*max-content/)
  assert.match(handle, /white-space:\s*nowrap/)
  assert.match(handle, /max-width:\s*calc\(100vw/)
  assert.match(dosage, /\.dosage-list__row,\s*\.dosage-sheet__head\s*\{\s*flex-wrap:\s*wrap/)
  assert.match(dosage, /:root\[data-text-size='gigantic'\] \.dose-chips--two\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/)
})
