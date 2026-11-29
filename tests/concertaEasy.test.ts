import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { blocksFor } from '../src/features/guidance/easyBlocks.ts'
import type { ReaderBlock, ReaderUnit } from '../src/features/guidance/leafletDemo.ts'

// The easy-interaction view of the Concerta card: chapter 4 (side effects) as short, plain bullets.

const FOLDER = 'src/data/leaflet-demos/5201314047384'
const card = JSON.parse(readFileSync(`${FOLDER}/index.json`, 'utf8')) as { chapters: { id: string; units: ReaderUnit[] }[] }
const ch4 = card.chapters.find((c) => c.id === 'ch4')!
const unit = (id: string) => ch4.units.find((u) => u.id === id)!
const rowsOf = (blocks: ReaderBlock[]) => blocks.flatMap((b) => ('rows' in b ? b.rows : []).map((r) => ('text' in r ? r.text : r.lines.join(' '))))
const textOf = (blocks: ReaderBlock[]) =>
  blocks.flatMap((b) => [...('title' in b ? [b.title] : []), ...('text' in b ? [b.text] : []), ...rowsOf([b])]).join('\n')

const SERIOUS = [
  'Αλλεργική αντίδραση: εξάνθημα, φαγούρα, πρήξιμο στο πρόσωπο ή στα χείλη, δυσκολία στην αναπνοή',
  'Καρδιά: έντονοι ή ακανόνιστοι παλμοί, πόνος στο στήθος, λιποθυμία',
  'Σκέψεις αυτοκτονίας, ή βλέπετε και ακούτε πράγματα που δεν υπάρχουν',
  'Κρίση ή σπασμός',
  'Πυρετός, μώλωπες ή εύκολη αιμορραγία',
]
const COMMON = [
  'Πονοκέφαλος',
  'Νευρικότητα, άγχος ή δυσκολία να κοιμηθείτε',
  'Ξηροστομία ή δίψα',
  'Λιγότερη όρεξη',
  'Πόνος στο στομάχι, ναυτία ή διάρροια',
  'Ζάλη',
  'Γρήγορος καρδιακός παλμός ή υψηλή πίεση',
]
const LINE = 'Αν παρατηρήσετε κάτι από αυτά, ενημερώστε τον γιατρό ή τον φαρμακοποιό σας.'
const URGENT_LINE = 'Αν παρατηρήσετε κάτι από αυτά, ενημερώστε αμέσως τον γιατρό ή τον φαρμακοποιό σας.'

test('easy view: the simplified lists as written, each group by its plain name, then the one line', () => {
  const serious = blocksFor(unit('c4-29'), true)
  assert.deepEqual(serious.map((b) => b.type), ['frequency', 'action'])
  assert.equal(serious[0].type === 'frequency' && serious[0].title, 'Αμέσως στον γιατρό:')
  assert.deepEqual(rowsOf(serious), SERIOUS)
  assert.deepEqual(serious[1], { type: 'action', text: URGENT_LINE, urgent: true })
  // The urgent line is the same as the other, with "αμέσως".
  assert.equal(URGENT_LINE.replace(' αμέσως', ''), LINE)

  const common = blocksFor(unit('c4-30'), true)
  assert.deepEqual(common.map((b) => b.type), ['frequency', 'action'])
  assert.equal(common[0].type === 'frequency' && common[0].title, 'Συχνές:')
  assert.deepEqual(rowsOf(common), COMMON)
  assert.deepEqual(common[1], { type: 'action', text: LINE })
})

test('detailed view: the existing rows, unchanged', () => {
  for (const id of ['c4-28', 'c4-29', 'c4-30', 'c4-31', 'c4-32']) assert.equal(blocksFor(unit(id), false), unit(id).blocks, id)
  // The long lists are still there, with their frequency groups.
  assert.equal(rowsOf(unit('c4-29').blocks).length, 20)
  assert.equal(rowsOf(unit('c4-30').blocks).length, 64)
  assert.match(textOf(unit('c4-30').blocks), /Πολύ συχνές \(μπορεί να επηρεάσουν περισσότερα από 1 στα 10 άτομα\)/)
  // The screen: only the easy view asks for the simplified blocks.
  const screen = readFileSync('src/features/guidance/LeafletDemoScreen.tsx', 'utf8')
  assert.match(screen, /content: <LeafletUnitContent unit=\{unit\} illustrated=\{false\} includeSource=\{false\} easy \/>/)
  assert.match(screen, /<LeafletUnitContent unit=\{unit\} greenCards=\{greenCards\} \/>/, 'the detailed reader does not')
  assert.match(screen, /\{blocksFor\(unit, easy\)\.map\(/)
})

test('no frequency number (and no dose or timing figure) in the easy view of chapter 4', () => {
  for (const u of ch4.units.filter((x) => x.id !== 'c4-32')) {
    const text = textOf(blocksFor(u, true))
    assert.ok(!/\d/.test(text), `${u.id}: ${text.match(/.{0,30}\d.{0,20}/)?.[0]}`)
    assert.ok(!/στα\s+\d|mg/i.test(text), u.id)
  }
  // c4-32 is unchanged: its only digits are the ΕΟΦ address and phone number.
  assert.equal(unit('c4-32').easyBlocks, undefined)
  // The growth unit drops only its "1 στα 10 παιδιά" row; nothing is added.
  const growth = unit('c4-31')
  assert.deepEqual(rowsOf(growth.easyBlocks!), rowsOf(growth.blocks).filter((r) => !/1 στα 10/.test(r)))
})

test('every simplified bullet comes from the leaflet\'s side-effects section', () => {
  const leaflet = readFileSync(`${FOLDER}/leaflet.md`, 'utf8')
  const section = leaflet.slice(leaflet.indexOf('4. Πιθανές ανεπιθύμητες ενέργειες Όπως'), leaflet.indexOf('5. Πώς να φυλάσσετε το Concerta'))
  assert.ok(section.length > 1000, 'section 4 found')
  // The leaflet's own words behind each plain bullet (στήθος = θώρακα, μώλωπες = εκχυμώσεις, πονοκέφαλος = κεφαλαλγία).
  const SOURCES: Record<string, string[]> = {
    [SERIOUS[0]]: ['σημεία αλλεργίας', 'εξάνθημα', 'φαγούρα', 'πρόσωπο, τα χείλη', 'δυσκολία στην αναπνοή'],
    [SERIOUS[1]]: ['ακανόνιστος καρδιακός παλμός', 'πόνος στο θώρακα', 'λιποθυμία'],
    [SERIOUS[2]]: ['σκέψεις ή συναισθήματα αυτοκτονίας', 'βλέπετε, αισθάνεστε ή ακούτε πράγματα που δεν είναι αληθινά'],
    [SERIOUS[3]]: ['κρίσεις (επιληπτικές κρίσεις, επιληπτικοί σπασμοί)'],
    [SERIOUS[4]]: ['αύξηση της θερμοκρασίας', 'αιμορραγία και εκχυμώσεις'],
    [COMMON[0]]: ['κεφαλαλγία'],
    [COMMON[1]]: ['νευρικότητας', 'άγχους', 'δυσκολία να κοιμηθείτε'],
    [COMMON[2]]: ['ξηροστομία, δίψα'],
    [COMMON[3]]: ['μειωμένη όρεξη'],
    [COMMON[4]]: ['πόνος στο στομάχι', 'ναυτίας', 'διάρροια'],
    [COMMON[5]]: ['ζάλη'],
    [COMMON[6]]: ['υψηλή αρτηριακή πίεση, γρήγορος καρδιακός παλμός'],
  }
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  for (const bullet of [...SERIOUS, ...COMMON]) {
    assert.ok(SOURCES[bullet], `a source for: ${bullet}`)
    for (const words of SOURCES[bullet]) assert.ok(plain(section).includes(plain(words)), `"${words}" (for "${bullet}") in section 4`)
  }
  // The same effects are in the detailed rows too: nothing new.
  const detailed = plain(textOf([...unit('c4-29').blocks, ...unit('c4-30').blocks]))
  for (const words of ['εξανθημα', 'λιποθυμια', 'αυτοκτονιας', 'σπασμοι', 'κεφαλαλγια', 'ξηροστομια', 'ορεξη', 'διαρροια', 'ζαλη', 'ταχυκαρδια']) {
    assert.ok(detailed.includes(words), words)
  }
})

test('plain Greek: no medical abbreviation, the same block types and icons as the detailed rows', () => {
  for (const id of ['c4-29', 'c4-30', 'c4-31']) {
    const easy = blocksFor(unit(id), true)
    assert.ok(!/\b[Α-ΩA-Z]{2,}\b/u.test(textOf(easy)), `${id}: no abbreviation`)
    const types = new Set(unit(id).blocks.map((b) => b.type))
    for (const block of easy) assert.ok(types.has(block.type), `${id}: ${block.type}`)
    const icons = new Set(ch4.units.flatMap((u) => u.blocks.flatMap((b) => ('rows' in b ? b.rows.map((r) => r.icon) : []))))
    for (const block of easy) for (const row of 'rows' in block ? block.rows : []) assert.ok(icons.has(row.icon), `${id}: icon ${row.icon}`)
  }
})
