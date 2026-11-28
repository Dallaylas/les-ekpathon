import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sentenceChunkEnd } from '../src/features/medicines/text.ts'
import { isLikelyEcho } from '../src/features/agent/echo.ts'
import { precheck } from '../src/features/agent/safety.ts'

// A leaflet-like text: sentences of 40–120 characters.
const sentence = (i: number) => `Πρόταση ${i} του φύλλου οδηγιών με αρκετές λέξεις για να μοιάζει αληθινή${' και πιο μεγάλη'.repeat(i % 4)}.`
const leaflet = Array.from({ length: 60 }, (_, i) => sentence(i + 1)).join(' ')

test('read_section chunks: about 1,200 characters, always ending at a sentence end', () => {
  let start = 0
  let chunks = 0
  while (start < leaflet.length) {
    const end = sentenceChunkEnd(leaflet, start, 1200)
    const chunk = leaflet.slice(start, end).trim()
    assert.ok(end > start, 'progresses')
    if (end < leaflet.length) {
      assert.match(chunk, /\.$/, `chunk ${chunks} ends mid-sentence: …${chunk.slice(-30)}`)
      assert.ok(chunk.length >= 400 && chunk.length <= 1620, `chunk ${chunks} is ${chunk.length} characters`)
    }
    start = end
    chunks++
  }
  assert.ok(chunks >= 3)
})

test('read_section chunks: a short section comes back whole; no sentence end falls back to a word end', () => {
  assert.equal(sentenceChunkEnd('Σύντομο κείμενο.', 0, 1200), 'Σύντομο κείμενο.'.length)
  const noStops = 'λέξη '.repeat(400)
  const end = sentenceChunkEnd(noStops, 0, 1200)
  assert.ok(end <= 1200 && end > 600)
  assert.equal(noStops[end], ' ')
})

test('read_section chunks: "π.χ." and decimals are not sentence ends', () => {
  const text = `${'α'.repeat(1100)} π.χ. 2.5 mg την ημέρα. Επόμενη πρόταση ${'β'.repeat(300)}.`
  const end = sentenceChunkEnd(text, 0, 1200)
  assert.match(text.slice(0, end), /την ημέρα\.$/)
})

test('echo: the assistant heard back through the microphone is not the user', () => {
  const spoken = 'Το DEPON είναι παυσίπονο και αντιπυρετικό. Παίρνετέ το με ένα ποτήρι νερό.'
  assert.equal(isLikelyEcho('είναι παυσίπονο και αντιπυρετικό', spoken), true)
  assert.equal(isLikelyEcho('Παίρνετε το με ένα ποτήρι νερό', spoken), true)
  assert.equal(isLikelyEcho('Μπορώ να πιω αλκοόλ με το Depon;', spoken), false)
  assert.equal(isLikelyEcho('σταμάτα', spoken), false)
  assert.equal(isLikelyEcho('  ', spoken), true)
  assert.equal(isLikelyEcho('Ποια φάρμακα έχω;', ''), false)
})

test('the two summary conversations reach the model (no dose pre-check)', () => {
  assert.equal(precheck('Πες μου για το Depon'), null)
  assert.equal(precheck('Τι οδηγίες έχει το Eliquis;'), null)
  assert.equal(precheck('Πώς παίρνω το Depon;'), null)
  assert.equal(precheck('Πώς να πάρω το Eliquis;'), null)
})
