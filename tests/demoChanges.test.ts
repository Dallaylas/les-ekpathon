import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { DEFAULT_TIMES, REMINDER_DEMO, REMINDER_NOTE, reminderSummary, reminderTimes, withOn, withTime } from '../src/features/medication/reminders.ts'
import { BUBBLE_SIZE, BUBBLE_STYLE, PANEL_MAX_FRACTION, bubbleBox, insideArea, panelBox } from '../src/features/agent/bubbleLayout.ts'

// --- 1. Demo database --------------------------------------------------------------

test('the database has exactly the five demo brands, each with its leaflet', () => {
  const db = JSON.parse(readFileSync('public/data/medicines/medicines.json', 'utf8'))
  const brands = db.medicines.map((m: { brand: string }) => m.brand)
  assert.deepEqual(brands, ['CONCERTA', 'ARICEPT', 'CIRCADIN', 'COMTAN', 'BETASERC'])
  assert.equal(db.count, 5)
  for (const m of db.medicines) assert.ok(existsSync(`public/data/medicines/${m.leaflet}`), m.leaflet)
  assert.match(db.license, /CC BY 4\.0/)
  const readme = readFileSync('public/data/medicines/README.md', 'utf8')
  assert.match(readme, /demo subset of 5 brands/i)
  assert.match(readme, /drugbase-gr/)
})

// --- 2. Reminders (demo) -----------------------------------------------------------

test('one proposed time per saved part of the day: once a day one time, twice two, and so on', () => {
  assert.deepEqual(reminderTimes(['morning']).map((t) => t.time), ['08:00'])
  assert.deepEqual(reminderTimes(['evening', 'morning']).map((t) => t.time), ['08:00', '20:00'], 'in the day’s order')
  assert.deepEqual(reminderTimes(['morning', 'noon', 'evening', 'night']).map((t) => t.time), ['08:00', '13:00', '20:00', '22:00'])
  assert.deepEqual(reminderTimes([]), [])
  assert.deepEqual(DEFAULT_TIMES, { morning: '08:00', noon: '13:00', evening: '20:00', night: '22:00' })
})

test('a changed time is saved with the medicine and used from then on', () => {
  const setting = withTime(withOn(undefined, true), 'morning', '07:30')
  assert.deepEqual(setting, { on: true, times: { morning: '07:30' } })
  assert.deepEqual(reminderTimes(['morning', 'evening'], setting).map((t) => t.time), ['07:30', '20:00'])
  assert.deepEqual(withTime(setting, 'morning', '25:00'), setting, 'an invalid time changes nothing')
  assert.deepEqual(reminderSummary(['morning'], setting), { on: true, times: ['Πρωί 07:30'], demo: true })
  assert.deepEqual(reminderSummary(['morning'], withOn(setting, false)), { on: false })
})

test('no notification is scheduled, and no dose is suggested', () => {
  const g = globalThis as Record<string, unknown>
  const touched: string[] = []
  g.Notification = class {
    static requestPermission() {
      touched.push('requestPermission')
    }
    constructor() {
      touched.push('new Notification')
    }
  }
  const realSetTimeout = globalThis.setTimeout
  g.setTimeout = (() => {
    touched.push('setTimeout')
  }) as unknown as typeof setTimeout
  try {
    const setting = withTime(withOn(undefined, true), 'night', '21:45')
    reminderTimes(['night'], setting)
    reminderSummary(['night'], setting)
  } finally {
    g.setTimeout = realSetTimeout
    delete g.Notification
  }
  assert.deepEqual(touched, [])
  const source = readFileSync('src/features/medication/reminders.ts', 'utf8') + readFileSync('src/features/medication/ReminderSection.tsx', 'utf8')
  assert.ok(!/Notification|serviceWorker|showNotification/.test(source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')))
  assert.equal(REMINDER_DEMO, 'Επίδειξη: δεν θα ηχήσει ειδοποίηση.')
  assert.equal(REMINDER_NOTE, 'Οι ώρες προτείνονται από το πρόγραμμα που έχετε αποθηκεύσει. Δεν υπολογίζεται δοσολογία.')
})

// --- 3. Subtler bubble -------------------------------------------------------------

/** The overlay area: between the top bar and the bottom bar of a phone screen. */
const area = { width: 390, height: 844 - 72 - 72 }

test('the small button is 56px, in the bottom-right corner, and off the bars', () => {
  const box = bubbleBox(area)
  assert.equal(BUBBLE_SIZE, 56)
  assert.equal(box.width, 56)
  assert.equal(box.height, 56)
  assert.equal(box.left + box.width, area.width - 12, 'right edge 12px in')
  assert.equal(box.top + box.height, area.height - 12, 'bottom edge 12px above the bottom bar')
  assert.ok(insideArea(box, area), 'does not overlap the top or bottom bar')
  assert.equal(BUBBLE_STYLE['--bubble-size'], '56px')
  // The CSS draws it from the same numbers, anchored bottom-right.
  const css = readFileSync('src/features/agent/bubble.css', 'utf8')
  const dot = css.slice(css.indexOf('.assistant-dot {'), css.indexOf('}', css.indexOf('.assistant-dot {')))
  for (const rule of ['right: var(--bubble-inset', 'bottom: var(--bubble-inset', 'width: var(--bubble-size', 'height: var(--bubble-size']) {
    assert.ok(dot.includes(rule), rule)
  }
})

test('the open panel covers at most the lower half', () => {
  const panel = panelBox(area)
  assert.equal(PANEL_MAX_FRACTION, 0.5)
  assert.ok(panel.height <= area.height / 2)
  assert.equal(panel.top + panel.height, area.height, 'anchored to the bottom')
  assert.ok(insideArea(panel, area))
  assert.equal(BUBBLE_STYLE['--bubble-panel-max'], '50%')
  const css = readFileSync('src/features/agent/bubble.css', 'utf8')
  const rule = css.slice(css.indexOf('.assistant-panel {'), css.indexOf('}', css.indexOf('.assistant-panel {')))
  assert.ok(rule.includes('max-height: var(--bubble-panel-max'))
  assert.ok(rule.includes('bottom: 0'))
})
