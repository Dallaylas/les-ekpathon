import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appliedNeeds } from '../src/features/profile/appliedNeeds.ts'

test('blind users: the vision need stays in the profile but does not scale the text', () => {
  const profile = { needs: { vision: 3 as const, dexterity: 2 as const } }
  assert.deepEqual(appliedNeeds(profile, { blind: true }), { dexterity: 2 })
  assert.deepEqual(profile.needs, { vision: 3, dexterity: 2 }, 'the profile itself is unchanged')
  assert.deepEqual(appliedNeeds(profile), { vision: 3, dexterity: 2 })
  assert.deepEqual(appliedNeeds(null, { blind: true }), {})
})
