import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultReaderView, type ReaderViewId } from '../src/features/guidance/readerView.ts'
import type { Profile } from '../src/types.ts'

const cases: { name: string; needs: Profile['needs']; expected: ReaderViewId }[] = [
  { name: 'empty profile', needs: {}, expected: 'easy-read' },
  { name: 'hearing needs alone', needs: { hearing: 3 }, expected: 'easy-read' },
  { name: 'mild vision needs', needs: { vision: 1 }, expected: 'enhanced-visibility' },
  { name: 'moderate vision needs', needs: { vision: 2 }, expected: 'enhanced-visibility' },
  { name: 'severe vision needs', needs: { vision: 3 }, expected: 'audio' },
  { name: 'severe vision with hearing needs', needs: { vision: 3, hearing: 1 }, expected: 'enhanced-visibility' },
  { name: 'comprehension dominates', needs: { comprehension: 3, vision: 2 }, expected: 'easy-read' },
  { name: 'attention dominates', needs: { attention: 3, dexterity: 2 }, expected: 'easy-read' },
  { name: 'memory dominates', needs: { memory: 2, dexterity: 1 }, expected: 'easy-read' },
  { name: 'dexterity dominates', needs: { dexterity: 3, vision: 2 }, expected: 'easy-interaction' },
  { name: 'vision wins a tie', needs: { vision: 2, dexterity: 2, memory: 2 }, expected: 'enhanced-visibility' },
  { name: 'dexterity wins a tie with reading', needs: { dexterity: 2, comprehension: 2 }, expected: 'easy-interaction' },
]

for (const { name, needs, expected } of cases) {
  test(`reader default with ${name}`, () => {
    assert.equal(defaultReaderView({ needs }), expected)
  })
}
