import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createConfirmations } from '../src/features/agent/confirmation.ts'
import {
  CANCELLED,
  checkCommand,
  confirmAnswer,
  interpretCommand,
  type Decision,
  type ScreenAction,
  type ScreenCommand,
} from '../src/features/voice/screenActions.ts'
import { createScreenTools } from '../src/features/voice/screenTools.ts'
import { SETTINGS_ORDER, SWITCHES, switchPatch, voiceControlOn } from '../src/features/settings/settingsList.ts'
import { SYSTEM_PROMPT, TOOLS } from '../api/agent.js'

// Voice navigation from the bubble: a sentence becomes one checked action on the current screen.

const HOME: ScreenAction[] = [
  { id: 'open-profile', label: 'Προφίλ και ρυθμίσεις', kind: 'button' },
  { id: 'tab-medicines', label: 'Τα φάρμακά μου', kind: 'tab' },
  { id: 'tab-assistant', label: 'Βοηθός', kind: 'tab' },
  { id: 'tab-add', label: 'Προσθήκη φαρμάκου', kind: 'tab' },
  { id: 'medicine-1', label: 'CONCERTA', kind: 'button' },
  { id: 'medicine-2', label: 'ARICEPT', kind: 'button' },
]
const SCAN: ScreenAction[] = [
  { id: 'enable-camera', label: 'Ενεργοποίηση κάμερας', kind: 'button' },
  { id: 'search-by-name', label: 'Αναζήτηση με όνομα', kind: 'button' },
]
const SEARCH: ScreenAction[] = [
  { id: 'search-field', label: 'Πεδίο αναζήτησης', kind: 'field' },
  { id: 'scan-instead', label: 'Σάρωση barcode', kind: 'button' },
  { id: 'result-concerta', label: 'CONCERTA', kind: 'button' },
]
const DETAIL: ScreenAction[] = [
  { id: 'dosage', label: 'Δοσολογία', kind: 'button' },
  { id: 'remove-medicine', label: 'Αφαίρεση από τα φάρμακά μου', kind: 'button', destructive: true },
]
const SETTINGS: ScreenAction[] = [
  { id: 'setting-highContrast', label: 'Υψηλή αντίθεση', kind: 'switch' },
  { id: 'delete-all', label: 'Διαγραφή όλων των δεδομένων', kind: 'button', destructive: true },
]
const CONFIRM: ScreenAction[] = [
  { id: 'confirm-medicine', label: 'Συνέχεια, είναι αυτό το φάρμακο', kind: 'button', destructive: true },
  { id: 'not-this', label: 'Δεν είναι αυτό, άλλο φάρμακο', kind: 'button' },
]
const SCREENS = { HOME, SCAN, SEARCH, DETAIL, SETTINGS, CONFIRM }

const commandOf = (d: Decision) => (d.kind === 'do' || d.kind === 'confirm' ? d.command : null)

test('the example sentences map to one action each', () => {
  assert.deepEqual(commandOf(interpretCommand('πάτα την αναζήτηση', SCAN)), { type: 'tap', id: 'search-by-name' })
  assert.deepEqual(commandOf(interpretCommand('γράψε Concerta στο πεδίο αναζήτησης', SEARCH)), {
    type: 'fill',
    id: 'search-field',
    value: 'Concerta',
  })
  assert.deepEqual(commandOf(interpretCommand('άνοιξε τα φάρμακά μου', SEARCH)), { type: 'open', route: 'medicines' })
  assert.deepEqual(commandOf(interpretCommand('Πίσω', SEARCH)), { type: 'back' })
  assert.deepEqual(commandOf(interpretCommand('κλείσε', HOME)), { type: 'close' })
  assert.deepEqual(commandOf(interpretCommand('κατέβα', DETAIL)), { type: 'scroll', direction: 'down' })
  assert.deepEqual(commandOf(interpretCommand('άνοιξε τη δοσολογία', DETAIL)), { type: 'tap', id: 'dosage' })
  assert.deepEqual(commandOf(interpretCommand('πάτα το Concerta', HOME)), { type: 'tap', id: 'medicine-1' })
})

test('after each action, one short sentence says what happened', () => {
  const said = (d: Decision) => (d.kind === 'do' ? d.say : '')
  assert.equal(said(interpretCommand('πάτα την αναζήτηση', SCAN)), 'Πάτησα «Αναζήτηση με όνομα».')
  assert.equal(said(interpretCommand('γράψε Concerta στο πεδίο αναζήτησης', SEARCH)), 'Έγραψα «Concerta» στο «Πεδίο αναζήτησης».')
  assert.equal(said(interpretCommand('άνοιξε τα φάρμακά μου', SEARCH)), 'Άνοιξα «Τα φάρμακά μου».')
  for (const screen of Object.values(SCREENS)) {
    for (const action of screen) {
      const d = interpretCommand(`πάτα ${action.label}`, screen)
      const text = d.kind === 'do' ? d.say : d.kind === 'confirm' ? d.question : d.kind === 'unknown' ? d.say : ''
      assert.ok(text.length > 0 && text.length <= 120, `${action.id}: ${text}`)
    }
  }
})

test('the mapping returns only ids that are on the current screen', () => {
  const sentences = [
    'πάτα την αναζήτηση', 'πάτα το κουμπί διαγραφής', 'άνοιξε τη δοσολογία', 'γράψε aricept', 'πάτα συνέχεια',
    'πάτα ρυθμίσεις', 'διάλεξε το concerta', 'πάτα το aricept', 'πάτα την κάμερα', 'γράψε 3 στο πεδίο δόσης',
    'κάνε κλικ στην προσθήκη', 'πάτα αφαίρεση', 'πάτα σάρωση', 'πάτα το πράσινο κουμπί', 'άνοιξε το προφίλ',
  ]
  for (const [name, screen] of Object.entries(SCREENS)) {
    const ids = new Set(screen.map((a) => a.id))
    for (const sentence of sentences) {
      const command = commandOf(interpretCommand(sentence, screen))
      if (command && (command.type === 'tap' || command.type === 'fill')) assert.ok(ids.has(command.id), `${name}: "${sentence}" → ${command.id}`)
    }
  }
  // The model's choice is checked the same way: an id from another screen does nothing.
  assert.equal(checkCommand({ type: 'tap', id: 'delete-all' }, HOME).kind, 'unknown')
  assert.equal(checkCommand({ type: 'tap', id: 'made-up' }, SEARCH).kind, 'unknown')
  assert.equal(checkCommand({ type: 'fill', id: 'scan-instead', value: 'x' }, SEARCH).kind, 'unknown', 'fill only into a field')
  assert.equal(checkCommand({ type: 'fill', id: 'search-field', value: '' }, SEARCH).kind, 'unknown')
  assert.equal(checkCommand({ type: 'open', route: 'settings-hack' }, HOME).kind, 'unknown')
  assert.equal(checkCommand({ type: 'scroll', direction: 'left' }, HOME).kind, 'unknown')
  assert.equal(checkCommand({ type: 'rm -rf' }, HOME).kind, 'unknown')
})

test('an unknown label does nothing, says so and asks again; it never guesses a button', () => {
  for (const sentence of ['πάτα το κόκκινο κουμπί', 'πάτα εκτύπωση', 'γράψε 5 στο πεδίο βάρους']) {
    const d = interpretCommand(sentence, SEARCH)
    assert.equal(d.kind, 'unknown', sentence)
    assert.equal(commandOf(d), null)
    assert.match((d as { say: string }).say, /Δεν βρήκα|Πείτε ξανά/)
  }
  assert.equal((interpretCommand('πάτα το κόκκινο κουμπί', SEARCH) as { say: string }).say, 'Δεν βρήκα «το κόκκινο κουμπί» σε αυτή την οθόνη. Πείτε ξανά τι να κάνω.')
  // Two equally good matches: it asks which one.
  const twins: ScreenAction[] = [
    { id: 'a', label: 'Άκυρο', kind: 'button' },
    { id: 'b', label: 'Άκυρο', kind: 'button' },
  ]
  assert.match((interpretCommand('πάτα άκυρο', twins) as { say: string }).say, /Ποιο να πατήσω;/)
  // Ordinary questions go to the assistant, not to the screen.
  for (const question of ['τι είναι το Concerta;', 'πώς το παίρνω;', 'διάβασέ μου τις παρενέργειες']) {
    assert.equal(interpretCommand(question, DETAIL).kind, 'not-command', question)
  }
})

test('destructive actions always ask first, with a spoken yes or no', () => {
  for (const [sentence, screen, id] of [
    ['πάτα αφαίρεση', DETAIL, 'remove-medicine'],
    ['πάτα διαγραφή όλων των δεδομένων', SETTINGS, 'delete-all'],
    ['πάτα συνέχεια', CONFIRM, 'confirm-medicine'],
  ] as const) {
    const d = interpretCommand(sentence, screen)
    assert.equal(d.kind, 'confirm', sentence)
    assert.deepEqual(commandOf(d), { type: 'tap', id })
    assert.match((d as { question: string }).question, /Πείτε ναι ή όχι\.$/)
  }
  assert.equal(confirmAnswer('ναι'), 'yes')
  assert.equal(confirmAnswer('Ναι, παρακαλώ'), 'yes')
  assert.equal(confirmAnswer('όχι'), 'no')
  assert.equal(confirmAnswer('άκυρο'), 'no')
  assert.equal(confirmAnswer('ναι αλλά όχι αυτό'), 'other', 'not a plain yes')
  assert.equal(CANCELLED, 'Εντάξει, δεν έγινε τίποτα.')
})

test('the model\'s screen_action: a delete waits for the user\'s yes; the assistant never confirms it itself', () => {
  type P = { kind: 'screen'; command: ScreenCommand }
  const confirmations = createConfirmations<P>()
  const done: ScreenCommand[] = []
  const tools = createScreenTools<P>({
    confirmations,
    enabled: () => true,
    actions: () => DETAIL,
    perform: (c) => (done.push(c), true),
    wrap: (command) => ({ kind: 'screen', command }),
    unwrap: (p) => p.command,
  })
  const remove = { action: 'tap', id: 'remove-medicine' }

  // 1. Asked: nothing happens yet.
  confirmations.userTurn('αφαίρεσε το concerta')
  assert.equal((tools.screen_action(remove) as { status: string }).status, 'confirmation_needed')
  assert.equal(done.length, 0)
  // Calling again in the same turn (the model "confirming" by itself) still does nothing.
  assert.equal((tools.screen_action(remove) as { status: string }).status, 'confirmation_needed')
  assert.equal(done.length, 0)
  assert.match(confirmations.deliver() ?? '', /Να πατήσω «Αφαίρεση από τα φάρμακά μου»;/)

  // 2. The user says no: dropped.
  confirmations.userTurn('όχι')
  assert.equal((tools.screen_action(remove) as { status: string }).status, 'confirmation_needed')
  assert.equal(done.length, 0)

  // 3. Asked again, the user says yes: done once.
  confirmations.deliver()
  confirmations.userTurn('ναι')
  assert.deepEqual(tools.screen_action(remove), { status: 'done', say: 'Πάτησα «Αφαίρεση από τα φάρμακά μου».' })
  assert.deepEqual(done, [{ type: 'tap', id: 'remove-medicine' }])

  // Not destructive: done at once. Unknown: nothing done.
  assert.equal((tools.screen_action({ action: 'tap', id: 'dosage' }) as { status: string }).status, 'done')
  assert.equal((tools.screen_action({ action: 'tap', id: 'delete-all' }) as { status: string }).status, 'no_match')
  assert.equal(done.length, 2)
  // The labels and ids only, never the page.
  const listed = tools.screen_actions() as { actions: { id: string; label: string }[] }
  assert.deepEqual(listed.actions.map((a) => a.id), ['dosage', 'remove-medicine'])
  assert.deepEqual(Object.keys(listed.actions[0]).sort(), ['id', 'kind', 'label'])
})

test('voice control off: the tools do nothing', () => {
  const tools = createScreenTools({
    confirmations: createConfirmations(),
    enabled: () => false,
    actions: () => DETAIL,
    perform: () => assert.fail('must not act'),
    wrap: (c) => c,
    unwrap: (c) => c,
  })
  assert.equal((tools.screen_action({ action: 'tap', id: 'dosage' }) as { error: string }).error, 'voice_control_off')
})

test('"Φωνητικός έλεγχος παντού": on by default for low-vision users, with an off switch', () => {
  assert.ok(SWITCHES.some((s) => s.id === 'voiceControl' && s.label === 'Φωνητικός έλεγχος παντού'))
  assert.equal(SETTINGS_ORDER[1], 'voiceControl')
  assert.equal(voiceControlOn({ assistantMode: 'low-vision' }), true)
  assert.equal(voiceControlOn({ assistantMode: 'off' }), false)
  assert.equal(voiceControlOn({ assistantMode: 'blind' }), false)
  assert.equal(voiceControlOn({ assistantMode: 'low-vision', voiceControl: false }), false, 'the off switch wins')
  assert.deepEqual(switchPatch('voiceControl', false, { cardMode: 'auto', vibrate: true, assistantMode: 'low-vision', describeScreen: false }), {
    voiceControl: false,
  })
})

test('screens register their actions; destructive ones are marked', () => {
  const read = (p: string) => readFileSync(p, 'utf8')
  // Either a data-voice-id attribute, or the voice prop of the shared RowButton.
  const marks = (source: string, id: string) =>
    [`data-voice-id="${id}"`, `data-voice-id={\`${id}`, `voice={{ id: '${id}'`, `voice={{ id: \`${id}`]
      .map((m) => source.indexOf(m))
      .find((i) => i >= 0) ?? -1
  const has = (p: string, id: string) => assert.ok(marks(read(p), id) >= 0, `${p}: ${id}`)
  // RowButton turns the voice prop into the same attributes.
  assert.match(read('src/components/ui/RowButton.tsx'), /data-voice-destructive=\{voice\?\.destructive \? '' : undefined\}/)
  has('src/features/home/HomeScreen.tsx', 'tab-add')
  has('src/features/myMedicines/MyMedicinesPage.tsx', 'medicine-')
  has('src/features/scan/ScanPage.tsx', 'search-by-name')
  has('src/features/medication/MedicationPicker.tsx', 'search-field')
  has('src/features/medication/DosageSheet.tsx', 'dosage-close')
  for (const [p, id] of [
    ['src/features/myMedicines/MedicineDetailScreen.tsx', 'remove-medicine'],
    ['src/features/myMedicines/MedicineDetailScreen.tsx', 'remove-medicine-yes'],
    ['src/features/profile/ProfileScreen.tsx', 'delete-all'],
    ['src/features/profile/ProfileScreen.tsx', 'delete-all-yes'],
    ['src/features/add/AddMedicineScreen.tsx', 'confirm-medicine'],
    ['src/features/add/AddMedicineScreen.tsx', 'save-medicine'],
  ]) {
    const source = read(p)
    const at = marks(source, id)
    assert.ok(at > 0, `${p}: ${id}`)
    // From the element's start to its click handler: the attributes and props of that element.
    const element = source.slice(source.lastIndexOf('<', at), source.indexOf('onClick', at))
    assert.match(element, /data-voice-destructive|destructive: true/, `${id} is destructive`)
  }
})

test('the model gets the two screen tools and the rules', () => {
  const names = TOOLS.map((t: { function: { name: string } }) => t.function.name)
  assert.ok(names.includes('screen_actions') && names.includes('screen_action'))
  const action = TOOLS.find((t: { function: { name: string } }) => t.function.name === 'screen_action')
  assert.deepEqual(action.function.parameters.properties.action.enum, ['tap', 'fill', 'open', 'back', 'scroll'])
  assert.match(SYSTEM_PROMPT, /Never invent an id and never pick a different button/)
  assert.match(SYSTEM_PROMPT, /confirmation_needed/)
})
