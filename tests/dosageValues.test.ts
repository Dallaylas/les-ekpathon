import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  durationFromText,
  durationToText,
  formatDose,
  formatTimes,
  parseDose,
  parseTimes,
  stepDose,
  stepDuration,
} from '../src/features/medication/dosageValues.ts'

test('dose text ↔ stepper value, in the same text the form stores', () => {
  assert.deepEqual(parseDose('1 δισκίο'), { amount: 1, unit: 'tablet' })
  assert.deepEqual(parseDose('2 δισκία'), { amount: 2, unit: 'tablet' })
  assert.deepEqual(parseDose('1,5 κάψουλες'), { amount: 1.5, unit: 'capsule' })
  assert.deepEqual(parseDose('5 ml'), { amount: 5, unit: 'ml' })
  assert.equal(parseDose('ένα και μισό δισκίο'), null, 'other wording is kept, not guessed')
  assert.equal(parseDose(''), null)
  assert.equal(formatDose({ amount: 1, unit: 'tablet' }), '1 δισκίο')
  assert.equal(formatDose({ amount: 2, unit: 'tablet' }), '2 δισκία')
  assert.equal(formatDose({ amount: 1.5, unit: 'capsule' }), '1,5 κάψουλες')
  assert.equal(formatDose({ amount: 10, unit: 'mg' }), '10 mg')
})

test('steppers stay within their range', () => {
  assert.equal(stepDose(1, 1), 1.5)
  assert.equal(stepDose(0.5, -1), 0.5)
  assert.equal(stepDose(20, 1), 20)
  assert.equal(stepDuration(0, -1), 0)
  assert.equal(stepDuration(29, 1), 30)
  assert.equal(stepDuration(365, 1), 365)
  assert.equal(durationFromText('30'), 30)
  assert.equal(durationFromText(''), 0, 'ongoing')
  assert.equal(durationToText(0), '')
  assert.equal(durationToText(14), '14')
})

test('times are stored as the same text field: valid, sorted, no duplicates', () => {
  assert.deepEqual(parseTimes('08:00, 20:00'), ['08:00', '20:00'])
  assert.deepEqual(parseTimes('πρωί 8'), [])
  assert.deepEqual(parseTimes(undefined), [])
  assert.equal(formatTimes(['20:00', '08:00', '08:00', '']), '08:00, 20:00')
})
