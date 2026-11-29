import assert from 'node:assert/strict'
import test from 'node:test'
import guide from '../src/data/leaflet-demos/5201314047384/index.json' with { type: 'json' }

test('the illustrated Concerta guide has no isolated words or dangling conjunctions', () => {
  for (const chapter of guide.chapters) {
    for (const unit of chapter.units) {
      for (const block of unit.blocks) {
        for (const row of block.rows ?? []) {
          for (const text of row.lines ?? [row.text]) {
            const words = text?.match(/\p{L}+/gu) ?? []
            assert.ok(words.length > 1, `${unit.id}: ${text}`)
            assert.doesNotMatch(words.at(-1)!, /^(και|ή)$/iu, `${unit.id}: ${text}`)
          }
        }
      }
    }
  }
})

test('reader headings are separate from the first sentence', () => {
  for (const chapter of guide.chapters) {
    for (const unit of chapter.units) {
      const block = unit.blocks[0]
      const first = block.text ?? block.rows?.[0]?.text ?? block.rows?.[0]?.lines?.[0]
      if (first) assert.ok(!first.startsWith(unit.title), unit.id)
    }
  }
})

test('warnings have a separate introduction and mental health examples fit in two short paragraphs', () => {
  const precautions = guide.chapters.find((chapter) => chapter.id === 'ch2')!.units
  assert.equal(precautions.find((unit) => unit.id === 'c2-6')!.blocks[0].type, 'intro')
  const mentalHealth = precautions.find((unit) => unit.id === 'c2-7')!.blocks
    .flatMap((block) => block.rows ?? [])
    .find((row) => row.lines?.some((line) => line.includes('ψευδαισθήσεις')))
  assert.equal(mentalHealth?.lines?.length, 2)
})
