import assert from 'node:assert/strict'
import test from 'node:test'
import metadata from '../src/data/leaflet-demos/5201314047384/metadata.json' with { type: 'json' }
import { searchMedicines } from '../src/features/medicines/search.ts'
import type { Medicine } from '../src/features/medicines/types.ts'

const concerta: Medicine = {
  id: 'concerta',
  brand: metadata.brand,
  aliases: metadata.aliases,
  substances: [metadata.substance],
  primary_atc: '',
  mahs: [],
  has_pil: true,
  leaflet: '',
  packages: [],
}

test('Concerta is searchable by its brand and Greek spellings', () => {
  for (const query of ['Concerta', 'Κονσέρτα', 'ΚΟΝΤΣΕΡΤΑ', 'κονσ', metadata.substance]) {
    assert.deepEqual(searchMedicines([concerta], query), [concerta], query)
  }
})
