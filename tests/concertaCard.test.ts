import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const FILE = 'src/data/leaflet-demos/5201314047384/index.json'
type Row = { icon: string; text?: string; lines?: string[] }
type Block = { type: string; rows?: Row[]; text?: string; title?: string }
type Unit = { id: string; title: string; question: string; blocks: Block[]; source: string }
type Chapter = { id: string; title: string; units: Unit[] }
const card = JSON.parse(readFileSync(FILE, 'utf8')) as { chapters: Chapter[] }
const rowText = (row: Row) => row.text ?? (row.lines ?? []).join(' ')

test('instructions first: "Πώς το παίρνω" leads, the rest follows in its old order', () => {
  assert.deepEqual(
    card.chapters.map((c) => c.id),
    ['ch3', 'ch1', 'ch2', 'ch4', 'ch5', 'ch6'],
  )
  assert.equal(card.chapters[0].title, '1. Πώς το παίρνω;')
  assert.equal(card.chapters[1].title, '2. Τι είναι το φάρμακο;')
  // Numbered in the order shown, 1 to 6 (not the leaflet's own section numbers).
  assert.deepEqual(
    card.chapters.map((c) => Number.parseInt(c.title, 10)),
    [1, 2, 3, 4, 5, 6],
  )
  // Its units in the order a patient needs them: how to take it, a missed dose, too much, stopping,
  // no better after a month, misuse, more questions.
  assert.deepEqual(
    card.chapters[0].units.map((u) => u.id),
    ['c3-18', 'c3-24', 'c3-23', 'c3-25', 'c3-21', 'c3-22', 'c3-27'],
  )
  // The first unit's rows: when and with what, swallow whole, food; then the doctor's part.
  assert.deepEqual(
    card.chapters[0].units[0].blocks[0].rows!.map((r) => r.icon),
    ['water', 'noTablet', 'meal', 'doctor', 'doctor', 'doctor'],
  )
  // The flashcard and the reader both draw the chapters in the file's order, so they open on the instructions.
  const screen = readFileSync('src/features/guidance/LeafletDemoScreen.tsx', 'utf8')
  assert.match(screen, /const sections = loaded\.chapters\.map\(/)
  assert.match(screen, /\{loaded\.chapters\.map\(\(chapter\) => \(/)
})

test('no row gives a dose number (no "mg")', () => {
  for (const chapter of card.chapters)
    for (const unit of chapter.units)
      for (const block of unit.blocks) {
        for (const row of block.rows ?? []) assert.ok(!/\bmg\b/i.test(rowText(row)), `${unit.id}: ${rowText(row).slice(0, 60)}`)
        if (block.text) assert.ok(!/\bmg\b/i.test(block.text), unit.id)
      }
})

test('all chapters have distinct questions and storage covers all four topics', () => {
  for (const chapter of card.chapters) {
    const questions = chapter.units.map((unit) => unit.question)
    assert.ok(questions.length >= 2, chapter.id)
    assert.equal(new Set(questions).size, questions.length, chapter.id)
    for (const question of questions) assert.match(question, /^\S.+;$/u)
  }

  const storage = card.chapters.find((chapter) => chapter.id === 'ch5')!
  assert.deepEqual(storage.units.map((unit) => unit.id), ['c5-33', 'c5-expiry', 'c5-sachets', 'c5-disposal'])
  assert.deepEqual(storage.units.map((unit) => unit.blocks[0].rows?.length), [3, 2, 2, 3])
})

test('no unit or block is empty, and every row keeps its icon', () => {
  for (const chapter of card.chapters) {
    assert.ok(chapter.units.length > 0, chapter.id)
    for (const unit of chapter.units) {
      assert.ok(unit.blocks.length > 0, unit.id)
      assert.ok(unit.source, `${unit.id} keeps its source`)
      for (const block of unit.blocks) {
        if (block.rows) assert.ok(block.rows.length > 0, `${unit.id}: empty block`)
        for (const row of block.rows ?? []) assert.ok(row.icon && (row.text || row.lines?.length), unit.id)
      }
    }
  }
})

test('the units asked for are removed, and the trimmed ones keep exactly the chosen rows', () => {
  const ids = card.chapters.flatMap((c) => c.units.map((u) => u.id))
  for (const removed of ['c1-4', 'c2-8', 'c2-10', 'c2-11', 'c2-15', 'c2-16', 'c3-19', 'c3-20']) assert.ok(!ids.includes(removed), removed)
  for (const kept of ['c3-21', 'c3-22', 'c2-14']) assert.ok(ids.includes(kept), kept)
  const unit = (id: string) => card.chapters.flatMap((c) => c.units).find((u) => u.id === id)!
  assert.equal(unit('c1-2').blocks[0].rows!.length, 3)
  assert.equal(unit('c1-3').blocks[0].rows!.length, 2)
  assert.equal(unit('c2-6').blocks[0].type, 'intro', 'intro kept')
  assert.equal(unit('c2-6').blocks[1].rows!.length, 5)
  assert.equal(unit('c2-7').blocks[1].rows!.length, 5)
  assert.equal(unit('c2-9').blocks[0].rows!.length, 3)
  assert.equal(unit('c2-12').blocks[0].rows!.length, 1)
  assert.equal(unit('c2-13').blocks[0].rows!.length, 1)
  assert.equal(unit('c3-18').blocks[0].rows!.length, 6)
  assert.equal(unit('c3-18').blocks[0].rows![3].text, 'Ακολουθείτε πάντα τη δοσολογία και τις οδηγίες λήψης που όρισε ο γιατρός για εσάς ή το παιδί σας.')
  assert.equal(unit('c3-18').blocks[0].rows![0].text, 'Εσείς ή το παιδί σας θα πρέπει να παίρνετε το Concerta μια φορά κάθε ημέρα το πρωί με ένα ποτήρι νερό.')
})

test('the trial notice text appears nowhere in src', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? walk(path) : [path]
    })
  for (const path of walk('src')) {
    const text = readFileSync(path, 'utf8')
    assert.ok(!text.includes('Δοκιμαστικός οδηγός'), path)
    assert.ok(!text.includes('δεν έχουν ελεγχθεί ανεξάρτητα'), path)
    assert.ok(!text.includes('leaflet-reader__notice'), path)
  }
})
