import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SCAN_ROUTE, createScanRequests } from '../src/features/scan/scanRequest.ts'

// The bubble's "open the scanner" opens the full scan page (#scan), not a small window.

test('a scan request navigates to the full scan page and hands the outcome back once', () => {
  const scans = createScanRequests<string>()
  const went: string[] = []
  const got: string[] = []
  assert.equal(scans.pending(), false)
  scans.open((o) => got.push(o), (path) => went.push(path))
  assert.deepEqual(went, [SCAN_ROUTE])
  assert.equal(SCAN_ROUTE, 'scan')
  assert.equal(scans.pending(), true)
  assert.equal(scans.finish('found'), true)
  assert.equal(scans.finish('cancelled'), false, 'only once')
  assert.deepEqual(got, ['found'])
  assert.equal(scans.pending(), false)
})

test('the scan page is a full screen route, and the bubble has no scanner of its own', () => {
  const app = readFileSync('src/App.tsx', 'utf8')
  assert.match(app, /if \(route\.id === 'scan'\) return <BubbleScanScreen \/>/)
  assert.match(app, /hidden=\{route\.id === 'agent' \|\| route\.id === 'scan'\}/, 'the bubble hides over the scan page')
  assert.match(readFileSync('src/routing/useRoute.ts', 'utf8'), /'agent', 'scan'\]/)

  const screen = readFileSync('src/features/scan/BubbleScanScreen.tsx', 'utf8')
  assert.match(screen, /<AssistantScan/)
  assert.match(screen, /navigateBack\(\)/, 'back to the assistant after the scan')
  // AssistantScan is a whole MobileShell page with the camera.
  assert.match(readFileSync('src/features/agent/AssistantParts.tsx', 'utf8'), /<MobileShell scroll=\{false\} header=\{<TopBar title="Σάρωση barcode"/)

  const bubble = readFileSync('src/features/agent/AssistantBubble.tsx', 'utf8')
  assert.ok(!/<ScanPage/.test(bubble), 'no small scanner in the panel')
  assert.match(bubble, /bubbleScan\.open\(/)
  assert.match(bubble, /setOpen\(true\)\s*\n\s*closeScan\(outcome\)/, 'the conversation is open on return')
})
