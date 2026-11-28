import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NOT_COVERED, keywordStems, matchLeaflet } from '../src/features/agent/leafletQa.ts'
import type { LeafletDoc } from '../src/features/medicines/leaflet'

const doc: LeafletDoc = {
  kind: 'pil',
  scope: 'TAB | 500MG/TAB',
  source: 'ΕΟΦ',
  sections: [
    { number: '1', title: '1. Τι είναι', text: 'Το Δοκιμίνη είναι αναλγητικό. Χορηγείται για ελαφρύ πόνο και πυρετό.' },
    {
      number: '2',
      title: '2. Τι πρέπει να γνωρίζετε',
      text: 'Μην πάρετε το Δοκιμίνη αν είστε αλλεργικοί στην παρακεταμόλη. Το αλκοόλ μπορεί να αλληλεπιδράσει με το φάρμακο. Η οδήγηση δεν επηρεάζεται.',
    },
    { number: '5', title: '5. Φύλαξη', text: 'Φυλάσσετε σε θερμοκρασία κάτω των 25 βαθμών. Να φυλάσσεται μακριά από τα παιδιά.' },
  ],
}

test('a question the leaflet does not cover returns not_covered_by_leaflet', () => {
  assert.equal(matchLeaflet(doc, 'Μπορώ να κάνω εμβόλιο γρίπης;'), NOT_COVERED)
  assert.equal(matchLeaflet(doc, 'τι;'), NOT_COVERED) // no keywords at all
})

test('matching sentences come back with section numbers, accent-insensitive', () => {
  const result = matchLeaflet(doc, 'Τι λέει για το ΑΛΚΟΟΛ;')
  assert.notEqual(result, NOT_COVERED)
  assert.deepEqual(result, [
    { section: '2', sentence: 'Το αλκοόλ μπορεί να αλληλεπιδράσει με το φάρμακο.' },
  ])
})

test('inflected forms match by stem (θερμοκρασία ↔ θερμοκρασίες)', () => {
  const result = matchLeaflet(doc, 'σε ποιες θερμοκρασίες φυλάσσεται;')
  assert.ok(Array.isArray(result))
  assert.equal(result[0].section, '5')
})

test('at most 5 sentences', () => {
  const many: LeafletDoc = {
    ...doc,
    sections: [
      {
        number: '4',
        title: '4',
        text: Array.from({ length: 9 }, (_, i) => `Πονοκέφαλος εμφανίζεται σε ασθενείς ομάδα ${i}.`).join(' '),
      },
    ],
  }
  const result = matchLeaflet(many, 'πονοκέφαλος')
  assert.ok(Array.isArray(result))
  assert.equal(result.length, 5)
})

test('stopwords are ignored', () => {
  assert.deepEqual(keywordStems('Τι γράφει το φύλλο οδηγιών για το φάρμακο;'), [])
})
