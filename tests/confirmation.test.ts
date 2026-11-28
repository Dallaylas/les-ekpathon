import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createConfirmations, isYes } from '../src/features/agent/confirmation.ts'
import { MAX_DOSE_CHARS, describeRegimen, parseSchedule } from '../src/features/agent/schedule.ts'

test('isYes: plain yes answers only', () => {
  for (const text of ['Ναι', 'ναι.', 'ΝΑΙ!', 'Ναι, σωστά', 'εντάξει', 'ναι αποθήκευσέ το παρακαλώ', 'Μάλιστα']) {
    assert.equal(isYes(text), true, text)
  }
  for (const text of ['Όχι', 'ναι αλλά το βράδυ', 'ναι όχι', 'δεν ξέρω', 'αποθήκευσέ το', '', 'μη ναι']) {
    assert.equal(isYes(text), false, text)
  }
})

const remove = { kind: 'remove', id: 'm1' }

test('confirm: a change is approved only by a yes right after its question was spoken', () => {
  const c = createConfirmations<typeof remove>()
  c.userTurn('Σβήσε το Concerta')
  assert.deepEqual(c.request('remove:m1', 'Να αφαιρέσω;', remove), { approved: false, question: 'Να αφαιρέσω;' })
  // The model calling again in the same turn does not approve it.
  assert.equal(c.request('remove:m1', 'Να αφαιρέσω;', remove).approved, false)
  assert.equal(c.deliver(), 'Να αφαιρέσω;')
  assert.equal(c.deliver(), null) // handed over once

  c.userTurn('ναι')
  assert.deepEqual(c.request('remove:m1', 'Να αφαιρέσω;', remove), { approved: true, action: remove })
  // Used up: a second call asks again.
  assert.equal(c.request('remove:m1', 'Να αφαιρέσω;', remove).approved, false)
})

test('confirm: no, another answer, or a question never spoken all drop the change', () => {
  const c = createConfirmations<typeof remove>()
  c.ask('remove:m1', 'Q', remove)
  c.deliver()
  c.userTurn('όχι')
  assert.equal(c.request('remove:m1', 'Q', remove).approved, false)

  const other = createConfirmations<typeof remove>()
  other.ask('remove:m1', 'Q', remove)
  other.deliver()
  other.userTurn('ναι αλλά το βράδυ')
  assert.equal(other.request('remove:m1', 'Q', remove).approved, false)

  // Staged but never spoken (the turn was cut off): a yes does not count.
  const unspoken = createConfirmations<typeof remove>()
  unspoken.ask('remove:m1', 'Q', remove)
  unspoken.userTurn('ναι')
  assert.equal(unspoken.request('remove:m1', 'Q', remove).approved, false)
})

test('confirm: an approval is for its own target and for one turn only', () => {
  const c = createConfirmations<{ kind: string; id: string }>()
  c.ask('schedule:m1', 'Q', { kind: 'schedule', id: 'm1' })
  c.deliver()
  c.userTurn('ναι')
  // A different medicine is not approved, and staging it drops the approval.
  assert.equal(c.request('remove:m2', 'Q2', { kind: 'remove', id: 'm2' }).approved, false)
  assert.equal(c.request('schedule:m1', 'Q', { kind: 'schedule', id: 'm1' }).approved, false)

  const late = createConfirmations<{ kind: string }>()
  late.ask('remove:m1', 'Q', { kind: 'remove' })
  late.deliver()
  late.userTurn('ναι')
  late.userTurn('τι άλλο έχω;') // the model did not act on it; the next turn expires it
  assert.equal(late.request('remove:m1', 'Q', { kind: 'remove' }).approved, false)
})

test('confirm: the approved change is the one the user heard, not new arguments', () => {
  const c = createConfirmations<{ dose: string }>()
  c.request('schedule:m1', 'Q', { dose: '1 δισκίο' })
  c.deliver()
  c.userTurn('ναι')
  assert.deepEqual(c.request('schedule:m1', 'Q', { dose: '2 δισκία' }), { approved: true, action: { dose: '1 δισκίο' } })
})

test('schedule: valid fields are kept as given, only the fields sent', () => {
  assert.deepEqual(parseSchedule({ dose: '  1  δισκίο ' }), { patch: { dose: '1 δισκίο' } })
  assert.deepEqual(parseSchedule({ slots: ['evening', 'morning'], meal: 'after', duration: 30, unit: 'days' }), {
    patch: { slots: ['morning', 'evening'], meal: 'after', duration: '30', unit: 'days' },
  })
  assert.deepEqual(parseSchedule({ meal: null, duration: '' }), { patch: { meal: null, duration: '' } })
  assert.deepEqual(parseSchedule({ medicine_id: 'm1' }), { patch: {} })
})

test('schedule: bad fields are rejected', () => {
  for (const args of [
    { slots: ['dawn'] },
    { slots: 'morning' },
    { dose: 'x'.repeat(MAX_DOSE_CHARS + 1) },
    { dose: 2 },
    { meal: 'during' },
    { duration: 'δέκα' },
    { duration: '0' },
    { duration: '1.5' },
    { unit: 'years' },
  ]) {
    assert.ok('error' in parseSchedule(args), JSON.stringify(args))
  }
})

test('schedule: spoken description', () => {
  const regimen = { slots: ['morning', 'evening'], dose: '1 δισκίο', meal: 'after', duration: '30', unit: 'days' }
  assert.equal(describeRegimen(regimen), '1 δισκίο, πρωί και βράδυ, μετά το φαγητό, για 30 ημέρες')
  assert.equal(
    describeRegimen({ ...regimen, slots: ['morning', 'noon', 'night'], duration: '1', unit: 'months' }),
    '1 δισκίο, πρωί, μεσημέρι και νύχτα, μετά το φαγητό, για 1 μήνα',
  )
  assert.equal(describeRegimen({ ...regimen, meal: null, duration: '' }), '1 δισκίο, πρωί και βράδυ')
  assert.equal(describeRegimen({ slots: [], dose: '', meal: null, duration: '', unit: 'days' }), 'χωρίς δοσολογία')
})

test('schedule keeps stated times and frequency without assuming an ongoing duration', () => {
  const fields = { times: '08:15', frequency: 'κάθε δεύτερη ημέρα' }
  assert.deepEqual(parseSchedule(fields), { patch: fields })
  assert.equal(describeRegimen({ slots: [], dose: '', meal: null, duration: '', unit: 'days', ...fields }),
    '08:15, κάθε δεύτερη ημέρα')
  assert.deepEqual(parseSchedule({ times: 815 }), { error: 'times_must_be_text' })
})
