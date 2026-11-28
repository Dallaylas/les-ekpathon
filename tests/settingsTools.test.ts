import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createConfirmations } from '../src/features/agent/confirmation.ts'
import {
  createSettingsTools,
  parseSettingsPatch,
  type SettingsChange,
  type SettingsPatch,
  type SettingsValues,
} from '../src/features/agent/settingsTools.ts'

/** Tools over an in-memory settings object; writes are recorded. */
function setup(initial: Partial<SettingsValues> = {}) {
  const values: SettingsValues = { card_mode: 'auto', vibrate: true, assistant_mode: 'blind', vision_level: 2, ...initial }
  const writes: SettingsPatch[] = []
  const confirmations = createConfirmations<SettingsChange>()
  const tools = createSettingsTools<SettingsChange>({
    confirmations,
    read: () => ({ ...values }),
    write: (patch) => {
      writes.push(patch)
      Object.assign(values, patch)
    },
  })
  const update = (args: Record<string, unknown>) => tools.update_settings(args) as Record<string, unknown>
  /** The screen speaks the question, then the user answers. */
  const answer = (text: string) => {
    confirmations.deliver()
    confirmations.userTurn(text)
  }
  return { values, writes, tools, update, answer }
}

test('update_settings rejects unknown fields and invalid values, and changes nothing', () => {
  const { update, writes } = setup()
  for (const args of [
    { card_mode: 'xyz' },
    { vision_level: 5 },
    { vision_level: '2' },
    { vision_level: 1.5 },
    { assistant_mode: 'on' },
    { vibrate: 'no' },
    { api_key: 'x' },
    { card_mode: 'simple', delete_all: true }, // a valid field next to an unknown one: still rejected
    {},
  ]) {
    assert.ok('error' in update(args), JSON.stringify(args))
  }
  assert.deepEqual(writes, [])
  assert.ok('error' in parseSettingsPatch({ hearing: 3 }))
})

test('reading mode, vibration and vision levels 1-3 apply at once', () => {
  const { update, values, writes } = setup()
  const result = update({ card_mode: 'simple' })
  assert.equal(result.status, 'changed')
  assert.deepEqual(result.changed, { card_mode: 'κάρτα σε απλή μορφή' })
  assert.equal(values.card_mode, 'simple')

  update({ vibrate: false })
  update({ vision_level: 3 })
  update({ card_mode: 'detailed' })
  assert.deepEqual(writes, [{ card_mode: 'simple' }, { vibrate: false }, { vision_level: 3 }, { card_mode: 'detailed' }])
  assert.equal(values.vibrate, false)
  assert.equal(values.vision_level, 3)
})

test('turning voice help off waits for a yes; a no leaves it on', () => {
  const { update, answer, values, writes } = setup({ assistant_mode: 'blind' })
  const asked = update({ assistant_mode: 'off' })
  assert.equal(asked.status, 'confirmation_needed')
  assert.match(String(asked.question), /κλείσω τη φωνητική βοήθεια/)
  assert.equal(values.assistant_mode, 'blind')

  answer('όχι')
  assert.equal(update({ assistant_mode: 'off' }).status, 'confirmation_needed') // asks again, nothing saved
  assert.equal(values.assistant_mode, 'blind')
  assert.deepEqual(writes, [])

  answer('ναι')
  assert.equal(update({ assistant_mode: 'off' }).status, 'changed')
  assert.equal(values.assistant_mode, 'off')
})

test('switching between blind and low-vision, and vision level 0, are confirmed first', () => {
  const lowVision = setup({ assistant_mode: 'blind' })
  assert.equal(lowVision.update({ assistant_mode: 'low-vision' }).status, 'confirmation_needed')
  lowVision.answer('ναι')
  lowVision.update({ assistant_mode: 'low-vision' })
  assert.equal(lowVision.values.assistant_mode, 'low-vision')

  const back = setup({ assistant_mode: 'low-vision' })
  assert.equal(back.update({ assistant_mode: 'blind' }).status, 'confirmation_needed')
  assert.deepEqual(back.writes, [])

  const vision = setup({ vision_level: 2 })
  assert.equal(vision.update({ vision_level: 0 }).status, 'confirmation_needed')
  assert.equal(vision.values.vision_level, 2)
  vision.answer('ναι')
  vision.update({ vision_level: 0 })
  assert.equal(vision.values.vision_level, 0)

  // Turning voice help on from off applies at once.
  const on = setup({ assistant_mode: 'off' })
  assert.equal(on.update({ assistant_mode: 'low-vision' }).status, 'changed')
})

test('a yes approves only the change that was asked about', () => {
  const { update, answer, values } = setup({ assistant_mode: 'blind', vision_level: 2 })
  update({ assistant_mode: 'off' })
  answer('ναι')
  // A different confirmed change is asked about, not applied.
  assert.equal(update({ vision_level: 0 }).status, 'confirmation_needed')
  assert.equal(values.vision_level, 2)
  assert.equal(values.assistant_mode, 'blind')
})

test('a mixed request applies the safe part now and confirms the rest', () => {
  const { update, values } = setup({ assistant_mode: 'blind' })
  const result = update({ card_mode: 'simple', assistant_mode: 'off' })
  assert.equal(result.status, 'confirmation_needed')
  assert.equal(values.card_mode, 'simple')
  assert.equal(values.assistant_mode, 'blind')
})

test('get_settings returns the four values only, no keys or server values', () => {
  const { tools } = setup()
  const result = tools.get_settings({}) as Record<string, unknown>
  assert.deepEqual(Object.keys(result).sort(), ['assistant_mode', 'card_mode', 'spoken', 'vibrate', 'vision_level'])
  const text = JSON.stringify(result).toLowerCase()
  for (const secret of ['key', 'gemini', 'model', 'token', 'api']) assert.ok(!text.includes(secret), secret)
})
