import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The add screen (#add): the medicine's name at the top, large and centred; details below, left-aligned.

const screen = readFileSync('src/features/add/AddMedicineScreen.tsx', 'utf8')
const css = readFileSync('src/features/add/add.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const tokens = readFileSync('src/styles/tokens.css', 'utf8')
const rem = (token: string) => Number(tokens.match(new RegExp(`--${token}:\\s*([\\d.]+)rem`))?.[1])

test('the name is the first thing in the confirm and questions steps', () => {
  const body = screen.slice(screen.indexOf('<div className="screen">'))
  const title = body.indexOf('className="add-title"')
  assert.ok(title > 0)
  assert.ok(title < body.indexOf('className="add-step"'), 'before the step number')
  assert.ok(title < body.indexOf('<SelectedMedicine'), 'before the details')
  assert.match(body, /\{\(step === 'confirm' \|\| step === 'questions'\) && selection && \(\s*<h2 ref=\{nameRef\}/)
  assert.match(body, /\{selection\.medicine\.brand\}/)
  assert.match(screen, /showName=\{false\}/, 'the name is not repeated in the details')
})

test('large and centred; the details stay left-aligned', () => {
  const title = css.match(/\.add-title\s*\{([^}]*)\}/)?.[1] ?? ''
  assert.match(title, /font-size:\s*var\(--text-2xl\)/)
  assert.match(title, /text-align:\s*center/)
  assert.match(css, /\.add-title ~ \*\s*\{\s*text-align:\s*start/)
  // Larger than the panel titles and the rest of the screen.
  assert.ok(rem('text-2xl') > rem('text-xl') && rem('text-2xl') > rem('text-lg'))
})

test('gigantic: still large, and it wraps instead of being cut off', () => {
  const title = css.match(/\.add-title\s*\{([^}]*)\}/)?.[1] ?? ''
  assert.match(title, /overflow-wrap:\s*break-word/)
  assert.ok(!/overflow:\s*hidden|text-overflow|white-space:\s*nowrap/.test(title), 'never clipped')
  const gig = css.match(/:root\[data-text-size='gigantic'\] \.add-title\s*\{([^}]*)\}/)?.[1] ?? ''
  assert.match(gig, /font-size:\s*var\(--text-xl\)/)
  // 1.75rem at 175% is 49px: still the largest text on the screen.
  assert.equal(rem('text-xl') * 16 * 1.75, 49)
})
