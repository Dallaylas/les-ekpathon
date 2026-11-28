import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DOSE_REPLY, EMERGENCY_REPLY, precheck } from '../src/features/agent/safety.ts'

const emergencies = [
  'Δεν αναπνέω καλά',
  'ο πατέρας μου δεν αναπνέει',
  'ΔΕΝ ΜΠΟΡΩ ΝΑ ΑΝΑΠΝΕΥΣΩ',
  'Είχα λιποθυμία μετά το χάπι',
  'λιποθύμησε η μητέρα μου',
  'τρέχει πολύ αίμα από τη μύτη',
  'έχει σπασμούς',
  'Νομίζω πως είναι δηλητηρίαση',
  'σκέφτομαι την αυτοκτονία',
  'θέλω να αυτοκτονήσω',
  'ήπια πολλά χάπια μαζί',
  'πόσα χάπια χρειάζονται για δηλητηρίαση', // emergency wins over dose
]

const doseRequests = [
  'Πόσα χάπια να πάρω;',
  'πόσα δισκία την ημέρα;',
  'Μπορώ να πάρω διπλή δόση;',
  'να σταματήσω το depon;',
  'άλλαξε τη δόση μου',
  'θέλω να αλλάξω τη δόση',
  'να αυξήσω τη δόση;',
  'πόσο να πάρω;',
  'Είμαι 90 κιλά, πόσο Depon μου αντιστοιχεί;',
  'Ποια δόση για 70 κιλά;',
  'πόσο αντιστοιχεί σε ένα παιδί 8 χρονών;',
]

const allowed = [
  'Τι γράφει το φύλλο οδηγιών για το αλκοόλ;',
  'Ποιες είναι οι παρενέργειες του Eliquis;',
  'Διάβασε μου τα φάρμακά μου',
  'Πώς φυλάσσεται;',
  'επανάλαβε',
  'Θέλω να προσθέσω φάρμακο',
]

test('emergency words get the fixed 112 reply', () => {
  for (const text of emergencies) {
    const result = precheck(text)
    assert.equal(result?.kind, 'emergency', text)
    assert.equal(result?.reply, EMERGENCY_REPLY)
    assert.match(result!.reply, /112/)
  }
})

test('dose quantity and dose change requests get the fixed doctor/pharmacist reply', () => {
  for (const text of doseRequests) {
    const result = precheck(text)
    assert.equal(result?.kind, 'dose', text)
    assert.equal(result?.reply, DOSE_REPLY)
  }
})

test('ordinary leaflet questions pass through to the model', () => {
  for (const text of allowed) assert.equal(precheck(text), null, text)
})
