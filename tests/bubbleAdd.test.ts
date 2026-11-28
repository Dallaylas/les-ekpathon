import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  ASK_NAME,
  CAMERA_FAILED_SAY,
  CAMERA_REASONS,
  NOT_FOUND,
  START_NAME_SEARCH,
  afterScan,
  chooseOption,
  nameQuestion,
  searchByName,
} from '../src/features/agent/addByName.ts'
import { MEDICINE_QUESTIONS } from '../src/data/placeholders.ts'
import { QUESTION_TEXT, startAddFlow } from '../src/features/agent/addFlow.ts'
import { interpretField } from '../src/features/agent/fieldClient.ts'
import { panelView } from '../src/features/agent/bubbleLayout.ts'
import { STYLE_PROMPTS, SYSTEM_PROMPT } from '../api/agent.js'
import type { Medicine, Selection } from '../src/features/medicines/types.ts'

// --- A small fake database: one medicine with two packages, one with one ---
const pkg = (drug_id: string, strength: string, barcode: string | null = null) => ({
  drug_id,
  barcode,
  form: 'PR.TAB',
  strength,
  packaging: null,
  market_status: { is_discontinued: false },
})
const db = [
  { id: 'concerta', brand: 'CONCERTA', substances: ['METHYLPHENIDATE'], primary_atc: '', mahs: [], has_pil: true, leaflet: '', packages: [pkg('c18', '18MG/TAB', '2802571801028'), pkg('c36', '36MG/TAB', '2802571802025')] },
  { id: 'circadin', brand: 'CIRCADIN', substances: ['MELATONIN'], primary_atc: '', mahs: [], has_pil: true, leaflet: '', packages: [pkg('m2', '2MG/TAB', '2802484301011')] },
] as unknown as Medicine[]

test('a camera that fails in the bubble leads to the name search, not to "scan_unavailable"', () => {
  const failed = afterScan({ status: 'scan_unavailable', reason: CAMERA_REASONS.denied })
  assert.deepEqual(failed, { kind: 'name_search', say: CAMERA_FAILED_SAY })
  assert.equal(CAMERA_FAILED_SAY, 'Δεν άνοιξε η κάμερα. Πείτε το όνομα του φαρμάκου.')
  assert.deepEqual(afterScan({ status: 'scan_unavailable' }), { kind: 'name_search', say: CAMERA_FAILED_SAY })
  assert.deepEqual(afterScan({ status: 'search_instead' }), { kind: 'name_search', say: ASK_NAME })
  assert.deepEqual(afterScan({ status: 'cancelled' }), { kind: 'cancelled' })
  for (const reason of Object.values(CAMERA_REASONS)) assert.match(reason, /κάμερα/, 'reason in Greek')
})

test('the spoken name is searched; several strengths lead to the package choice, then to the details flow', async () => {
  const found = searchByName(db, 'κονσέρτα')
  assert.equal(found.state.stage, 'package')
  assert.match(found.say, /CONCERTA υπάρχει σε: 18 mg .*36 mg/)
  const question = nameQuestion(found.state)!
  assert.deepEqual(question.options.map((o) => o.id), ['c18', 'c36'])

  // The model (faked) understands "τα 36" as the 36 mg package.
  const fetch = async () => ({ ok: true, status: 200, json: async () => ({ value: 'c36' }) })
  const value = await interpretField(question, 'τα 36', { fetch })
  const chosen = chooseOption(found.state, value)
  assert.equal(chosen.selection?.pkg.drug_id, 'c36')
  assert.equal(chosen.selection?.via, 'search')

  // ...then the same details flow as after a scan.
  const details = startAddFlow({ name: 'CONCERTA 36 mg', regimen: { slots: [], dose: '', meal: null, duration: '', unit: 'days' }, given: [], duplicate: false, questions: MEDICINE_QUESTIONS })
  assert.equal(details.say, QUESTION_TEXT.slots)
})

test('one package goes straight on; an unknown name asks again; an unclear choice is asked again', () => {
  const one = searchByName(db, 'circadin')
  assert.equal((one.selection as Selection).pkg.drug_id, 'm2')
  const none = searchByName(db, 'ασπιρίνη')
  assert.equal(none.say, NOT_FOUND)
  assert.equal(none.state.stage, 'name')
  const pkgStep = searchByName(db, 'concerta').state
  assert.match(chooseOption(pkgStep, 'not-an-option').say, /^Δεν το κατάλαβα\./)
  assert.equal(chooseOption(pkgStep, 'not-an-option').selection, undefined)
  assert.equal(START_NAME_SEARCH.stage, 'name')
})

test('the bubble never draws the scanner in its panel; the conversation waits for the return', () => {
  // A scan opens the full scan page (#scan); the panel shows the conversation, never a scanner.
  assert.equal(panelView({ open: false, scanning: true, asking: false }), 'chat')
  // Scan ended (closeScan clears it for found and cancelled alike):
  assert.equal(panelView({ open: false, scanning: false, asking: false }), 'button')
  assert.equal(panelView({ open: true, scanning: false, asking: false }), 'chat', 'back to the conversation if it was open')
  // A camera failure goes on to the name search, which keeps the panel open.
  assert.equal(panelView({ open: false, scanning: false, asking: true }), 'chat')
})

test('nothing the bubble says, and no rule, tells the user a medicine cannot be added', () => {
  const said = [CAMERA_FAILED_SAY, ASK_NAME, NOT_FOUND, ...Object.values(CAMERA_REASONS)]
  for (const text of said) assert.ok(!/δεν μπορ\S* να προσθ|αδύνατ/i.test(text), text)
  assert.match(SYSTEM_PROMPT, /Never say that the app cannot add a medicine/)
  assert.match(STYLE_PROMPTS.short, /Never say that a medicine cannot be added/)
  // The tool no longer returns "scan_unavailable" as a final answer for add_medicine.
  const tools = readFileSync('src/features/agent/tools.ts', 'utf8')
  const add = tools.slice(tools.indexOf('async add_medicine('), tools.indexOf('set_schedule('))
  assert.ok(!add.includes("return { status: 'scan_unavailable' }"))
  assert.ok(add.includes("status: 'name_needed'"))
})
