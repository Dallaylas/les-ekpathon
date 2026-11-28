import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ENABLE_CAMERA, SCAN_HINT, SCAN_SPOKEN, SCAN_TITLE, SEARCH_LABEL, voiceEnabled } from '../src/features/scan/scanText.ts'

test('scan screen texts', () => {
  assert.equal(SCAN_TITLE, 'Σάρωση φαρμάκου')
  assert.equal(SCAN_HINT, 'Τοποθετήστε το barcode στο πλαίσιο')
  assert.equal(ENABLE_CAMERA, 'Ενεργοποίηση κάμερας')
  assert.equal(SEARCH_LABEL, 'Αναζήτηση με όνομα')
  assert.ok(!SEARCH_LABEL.includes('φωνή'))
  assert.equal(
    SCAN_SPOKEN,
    'Σάρωση φαρμάκου. Τοποθετήστε το barcode στο πλαίσιο της κάμερας, ή πατήστε Αναζήτηση με όνομα για να πληκτρολογήσετε ή να πείτε το όνομα.',
  )
})

test('the scan screen speaks only when voice is on', () => {
  const session = (value: string | null) => ({ getItem: () => value })
  assert.equal(voiceEnabled(session('true'), 'off'), true, 'sessionStorage voiceEnabled = "true"')
  assert.equal(voiceEnabled(session(null), 'blind'), true)
  assert.equal(voiceEnabled(session(null), 'low-vision'), true)
  assert.equal(voiceEnabled(session(null), 'off'), false)
  assert.equal(voiceEnabled(session('false'), 'off'), false)
  assert.equal(voiceEnabled(null, 'off'), false)
  assert.equal(voiceEnabled({ getItem: () => { throw new Error('blocked') } }, 'off'), false)
})
