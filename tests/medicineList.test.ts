import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FIRST_COUNT, allMedicinesHeading, firstAlphabetical } from '../src/features/medicines/search.ts'
import { SEARCH_LABEL } from '../src/features/scan/scanText.ts'
import type { Medicine } from '../src/features/medicines/types.ts'

// Search label, and the list before a search: the count and the first five by name.

const db = JSON.parse(readFileSync('public/data/medicines/medicines.json', 'utf8')) as { medicines: Medicine[] }
const med = (brand: string, id = brand) => ({ id, brand }) as Medicine

test('the search label is "Αναζήτηση με όνομα" only', () => {
  assert.equal(SEARCH_LABEL, 'Αναζήτηση με όνομα')
  const scan = readFileSync('src/features/scan/ScanPage.tsx', 'utf8')
  assert.ok(!/ή φωνή/.test(scan), 'no "ή φωνή" left on the scan page')
})

test('the heading shows the number of drugs in the database', () => {
  assert.equal(allMedicinesHeading(db.medicines.length), `Όλα τα φάρμακα της βάσης (${db.medicines.length})`)
  assert.equal(db.count, db.medicines.length)
  const picker = readFileSync('src/features/medication/MedicationPicker.tsx', 'utf8')
  assert.match(picker, /allMedicinesHeading\(all\.length\)/)
  assert.match(picker, /firstAlphabetical\(all\)/)
})

test('the first five, in Greek alphabetical order, accent-insensitive', () => {
  const first = firstAlphabetical(db.medicines)
  assert.equal(first.length, Math.min(FIRST_COUNT, db.medicines.length))
  // A bigger database still shows five.
  assert.equal(firstAlphabetical([...db.medicines, ...db.medicines.map((m) => ({ ...m, id: `${m.id}-2` }))]).length, FIRST_COUNT)
  const names = db.medicines.map((m) => m.brand)
  const expected = [...names].sort((a, b) => a.localeCompare(b, 'el', { sensitivity: 'base' })).slice(0, 5)
  assert.deepEqual(first.map((m) => m.brand), expected)

  // Accents and case do not change the order; Greek letters sort in Greek order.
  const mixed = [med('Ωμέγα'), med('άλφα'), med('Βήτα'), med('αλφάβητο'), med('Γάμμα'), med('Δέλτα')]
  assert.deepEqual(firstAlphabetical(mixed).map((m) => m.brand), ['άλφα', 'αλφάβητο', 'Βήτα', 'Γάμμα', 'Δέλτα'])
})

test('display only: the database list is not changed', () => {
  const copy = db.medicines.map((m) => m.id)
  firstAlphabetical(db.medicines)
  assert.deepEqual(db.medicines.map((m) => m.id), copy)
})

test('display only: the saved medicines are not touched by the list', () => {
  const picker = readFileSync('src/features/medication/MedicationPicker.tsx', 'utf8')
  // The list reads the database and only reports a tap (onSelect); it never writes the saved medicines.
  assert.ok(!/savedMedicinesStore|addSavedMedicine|updateSavedMedicine|removeSavedMedicine/.test(picker))
  const search = readFileSync('src/features/medicines/search.ts', 'utf8')
  assert.ok(!/savedMedicines|localStorage/.test(search))
  // The same medicine objects, unchanged: a sorted copy of the list, nothing rewritten.
  const before = JSON.stringify(db.medicines)
  const first = firstAlphabetical(db.medicines)
  for (const medicine of first) assert.ok(db.medicines.includes(medicine))
  assert.equal(JSON.stringify(db.medicines), before)
})
