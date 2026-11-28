import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SYSTEM_PROMPT, TOOLS } from '../api/agent.js'
import { describeRegimen, parseSchedule } from '../src/features/agent/schedule.ts'

// Frequency and timetable come only from the user, never from the leaflet or drugbase-gr.

const tool = (name: string) => TOOLS.find((t) => t.function.name === name)!.function

test('the system prompt: no frequency, times a day or timetable from the leaflet or the database', () => {
  assert.match(SYSTEM_PROMPT, /Frequency and timetable come only from the user/)
  assert.match(SYSTEM_PROMPT, /Never state a frequency, a number of times per day or a timetable/)
  assert.match(SYSTEM_PROMPT, /from the leaflet, from read_section or ask_leaflet results, or from the medicine database \(search_medicine\)/)
  // Asked what the frequency or timetable is: the user sets it, and the assistant asks how often and when.
  assert.match(SYSTEM_PROMPT, /say that they set this themselves, as their doctor told them, and ask how often and at what times they take it/)
  // The "how to take" summary no longer reads out how often.
  assert.ok(!/how much and how often as written/.test(SYSTEM_PROMPT))
  assert.match(SYSTEM_PROMPT, /Leave out how often and at what times, even if section 3 says it/)
  // The rest of the leaflet reading is unchanged.
  assert.match(SYSTEM_PROMPT, /section 1 and section 3 right away/)
  assert.match(SYSTEM_PROMPT, /Explain only the leaflet text you received from the tools read_section and ask_leaflet/)
})

test('set_schedule accepts only what the user spoke or typed: no leaflet default', () => {
  const schedule = tool('set_schedule')
  assert.match(schedule.description, /Every value must be one the user spoke or typed/)
  assert.match(schedule.description, /never come from the leaflet or the medicine database, and there is no default/)
  const props = schedule.parameters.properties as Record<string, { description?: string; default?: unknown }>
  for (const key of ['frequency', 'times', 'slots']) {
    assert.match(props[key].description!, /never from the leaflet or the medicine database/i, key)
  }
  for (const [key, prop] of Object.entries(props)) assert.equal(prop.default, undefined, `${key}: no default`)
  assert.deepEqual(schedule.parameters.required, ['medicine_id'], 'no schedule field is required')
})

test('a call keeps only the fields the user gave; nothing is filled in', () => {
  // Only the slots the user said: no frequency or times appear.
  const parsed = parseSchedule({ slots: ['morning'] })
  assert.ok('patch' in parsed)
  assert.deepEqual(parsed.patch, { slots: ['morning'] })
  // The empty regimen has no frequency or times either, so a new medicine starts with none.
  const regimen = readFileSync('src/features/medication/regimen.ts', 'utf8')
  assert.match(regimen, /frequency: '',\s*times: '',/)
  const empty = { slots: [], dose: '', meal: null, duration: '', unit: 'days', frequency: '', times: '' }
  assert.equal(describeRegimen({ ...empty, ...parsed.patch } as Parameters<typeof describeRegimen>[0]), 'πρωί')
  // The user's own words are kept as they are.
  const said = parseSchedule({ frequency: 'δύο φορές την ημέρα', times: '8:00 και 20:00' })
  assert.ok('patch' in said)
  assert.deepEqual(said.patch, { frequency: 'δύο φορές την ημέρα', times: '8:00 και 20:00' })
})

test('the browser side builds a schedule from the saved one and the call only, never from the leaflet', () => {
  const tools = readFileSync('src/features/agent/tools.ts', 'utf8')
  const setSchedule = tools.slice(tools.indexOf('    set_schedule(args) {'), tools.indexOf('    remove_medicine('))
  assert.match(setSchedule, /const regimen = \{ \.\.\.saved\.regimen, \.\.\.parsed\.patch \}/)
  assert.ok(!/leaflet|loadLeaflet|sectionText|medicines\.json/i.test(setSchedule))
  const add = tools.slice(tools.indexOf('async add_medicine('), tools.indexOf('    set_schedule(args) {'))
  assert.match(add, /regimen: \{ \.\.\.EMPTY_REGIMEN, \.\.\.parsed\.patch \}/)
  assert.ok(!/loadLeaflet|sectionText/.test(add))
})
