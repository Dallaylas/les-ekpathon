import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CENTER_SIZE_PX,
  CORNER_INSET_PX,
  CORNER_SCALE,
  CORNER_SIZE_PX,
  HINT_DELAY_MS,
  SHRINK_FALLBACK_MS,
  SHRINK_MS,
  SPAWN_MS,
  TAP_TO_START,
  createOrbTimeline,
  type OrbView,
} from '../src/features/onboarding/onboardingOrb.ts'
import { installFirstTouch, type SpeakHandlers } from '../src/features/onboarding/firstTouch.ts'
import { VOICE_QUESTION_SPOKEN, VOICE_SCREEN, VOICE_SPOKEN } from '../src/features/onboarding/onboardingFlow.ts'
import { CONFIG, introProgress, orbRadius, withIntro } from '../src/components/visual/essence.ts'

// The essence orb on first launch: spawn, greeting on the first tap, the corner, removal.

/** A manual clock for the timeline's timers. */
function clock() {
  let now = 0
  let nextId = 1
  const timers = new Map<number, { at: number; callback: () => void }>()
  return {
    setTimer: (callback: () => void, ms: number) => {
      const id = nextId++
      timers.set(id, { at: now + ms, callback })
      return id
    },
    clearTimer: (id: unknown) => void timers.delete(id as number),
    pending: () => timers.size,
    advance(ms: number) {
      const end = now + ms
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!due) break
        timers.delete(due[0])
        now = due[1].at
        due[1].callback()
      }
      now = end
    },
  }
}

function setup(reducedMotion = false) {
  const time = clock()
  const views: OrbView[] = []
  const orb = createOrbTimeline({ reducedMotion, setTimer: time.setTimer, clearTimer: time.clearTimer, onChange: (v) => views.push(v) })
  orb.start()
  return { orb, time, views }
}

test('mount: the orb spawns in the middle over 2.2 s, once', () => {
  const { orb, time, views } = setup()
  assert.equal(SPAWN_MS, 2200)
  assert.deepEqual(orb.view, { place: 'center', mode: 'idle', spawned: false, hint: false, shown: true })
  time.advance(SPAWN_MS - 1)
  assert.equal(orb.view.spawned, false)
  time.advance(1)
  assert.equal(orb.view.spawned, true)
  assert.equal(views.filter((v) => v.spawned).length, 1, 'the spawn runs once')
  // The canvas plays the intro over the same 2.2 s: a point at first, the whole orb at the end.
  const spawn = withIntro(SPAWN_MS)
  assert.equal(spawn.intro.pointMs + spawn.intro.growMs, SPAWN_MS)
  assert.equal(introProgress(0, spawn), 0)
  assert.ok(introProgress(SPAWN_MS / 2, spawn) > 0 && introProgress(SPAWN_MS / 2, spawn) < 1)
  assert.equal(introProgress(SPAWN_MS, spawn), 1)
  // Later frames (another step) start whole: no second spawn.
  assert.equal(introProgress(0, withIntro(0)), 1)
  assert.equal(introProgress(CONFIG.intro.pointMs + CONFIG.intro.growMs, CONFIG), 1, 'the default intro is unchanged')
})

test('reduced motion: no spawn, the orb is in the corner at once and never animates', () => {
  const { orb, time, views } = setup(true)
  assert.deepEqual(orb.view, { place: 'corner', mode: 'idle', spawned: true, hint: false, shown: true })
  time.advance(SPAWN_MS)
  assert.equal(views.length, 0, 'nothing changes after the spawn time')
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.match(screen, /useState\(\(\) => initialOrbView\(reducedMotion\(\)\)\)/)
  const css = readFileSync('src/features/onboarding/onboarding.css', 'utf8')
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.essence-orb\.onboarding-orb \{\s*transition: none;/)
})

test('no tap 4 s after the spawn: "Πατήστε οπουδήποτε για να ξεκινήσετε" as text; a tap before that: never', () => {
  assert.equal(TAP_TO_START, 'Πατήστε οπουδήποτε για να ξεκινήσετε')
  const waiting = setup()
  waiting.time.advance(SPAWN_MS + HINT_DELAY_MS - 1)
  assert.equal(waiting.orb.view.hint, false)
  waiting.time.advance(1)
  assert.equal(waiting.orb.view.hint, true)
  waiting.orb.tap()
  assert.equal(waiting.orb.view.hint, false, 'the tap hides it')

  const quick = setup()
  quick.time.advance(1000)
  quick.orb.tap()
  quick.time.advance(SPAWN_MS + HINT_DELAY_MS)
  assert.equal(quick.orb.view.hint, false)

  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.match(screen, /\{orbView\.hint && <p className="onboarding-tap-hint">\{TAP_TO_START\}<\/p>\}/)
})

test('the greeting is not spoken on load, only on the first tap, then the voice question as before', () => {
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.match(screen, /speakOnOpen: false/)
  assert.ok(!/speakOnOpen: true/.test(screen))
  assert.match(screen, /speakQuestion: speakGreetingThenQuestion/)
  // Greeting first, then the question about voice help, unchanged.
  assert.equal(VOICE_SPOKEN, `${VOICE_SCREEN.greeting} ${VOICE_QUESTION_SPOKEN}`)
  assert.equal(VOICE_SCREEN.greeting, 'Γειά σας.')
  assert.match(screen, /speakWithEvents\(VOICE_SCREEN\.greeting, \{[\s\S]*?onEnd: \(\) => \{\s*orb\?\.greetingEnded\(\)[\s\S]*?speakWithEvents\(VOICE_QUESTION_SPOKEN/)

  // The first-touch flow with the screen's options: nothing is spoken until a tap.
  const target = new EventTarget()
  const spoken: SpeakHandlers[] = []
  installFirstTouch({
    target,
    isOnButton: () => false,
    unlock: () => {},
    speakQuestion: (handlers) => spoken.push(handlers),
    speakOnOpen: false,
    startMicrophone: () => {},
    onBlocked: () => {},
  })
  assert.equal(spoken.length, 0, 'not on load')
  target.dispatchEvent(new Event('pointerdown'))
  assert.equal(spoken.length, 1, 'on the first tap')
})

test('speaking while the greeting plays, idle afterwards; the orb shrinks into the corner when it ends', () => {
  const { orb, time } = setup()
  time.advance(SPAWN_MS + 500)
  orb.tap()
  orb.greetingStarted()
  assert.equal(orb.view.mode, 'speaking')
  assert.equal(orb.view.place, 'center')
  time.advance(SHRINK_FALLBACK_MS * 2)
  assert.equal(orb.view.place, 'center', 'no fallback while the greeting really plays')
  orb.greetingEnded()
  assert.deepEqual([orb.view.mode, orb.view.place], ['idle', 'corner'])
})

test('speech blocked or unavailable: the orb still shrinks, 4 s later and not before', () => {
  const blocked = setup()
  blocked.time.advance(SPAWN_MS)
  blocked.orb.tap()
  blocked.orb.speechFailed()
  blocked.time.advance(SHRINK_FALLBACK_MS - 1)
  assert.equal(blocked.orb.view.place, 'center')
  blocked.time.advance(1)
  assert.deepEqual([blocked.orb.view.mode, blocked.orb.view.place], ['idle', 'corner'])

  // A tap whose speech never even starts (e.g. ?unlock=off): the same fallback.
  const silent = setup()
  silent.orb.tap()
  silent.time.advance(SHRINK_FALLBACK_MS)
  assert.equal(silent.orb.view.place, 'corner')

  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.match(screen, /if \(!speechSupport\(\)\.synthesis\) \{\s*orb\?\.speechFailed\(\)/, 'unavailable')
  assert.match(screen, /onBlocked: \(\) => \{\s*orb\?\.speechFailed\(\)/, 'blocked')
})

test('the move: about 6rem (96px), ease-out over about 1.2 s, to the top-right below the safe-area inset', () => {
  assert.equal(SHRINK_MS, 1200)
  assert.equal(CORNER_SIZE_PX, 96)
  const css = readFileSync('src/features/onboarding/onboarding.css', 'utf8')
  const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`))![1]
  const orb = rule('.essence-orb.onboarding-orb')
  assert.match(orb, new RegExp(`width: ${CENTER_SIZE_PX}px;\\s*height: ${CENTER_SIZE_PX}px;`))
  assert.match(orb, /pointer-events: none/)
  for (const property of ['top', 'right', 'translate', 'scale']) assert.match(orb, new RegExp(`${property} 1\\.2s ease-out`))
  const corner = rule('.essence-orb.onboarding-orb--corner')
  // The box centre sits in the middle of a 96px square, 4px from the top (below the safe area) and right edges.
  const centre = CORNER_INSET_PX + CORNER_SIZE_PX / 2
  const half = CENTER_SIZE_PX / 2
  assert.match(corner, new RegExp(`top: calc\\(var\\(--safe-top\\) \\+ ${centre}px - ${half}px\\)`))
  assert.match(corner, new RegExp(`right: calc\\(${centre}px - ${half}px\\)`))
  assert.match(corner, new RegExp(`scale: ${CORNER_SCALE};`))
  assert.match(orb, /transform-origin: center/)
  // The orb itself, its outer soft layer plus its blur, is then about 96px across.
  const layer = CONFIG.orb.layers[0]
  const across = 2 * (orbRadius(CENTER_SIZE_PX, CENTER_SIZE_PX, 'idle') * layer.scale + layer.blur / 2) * CORNER_SCALE
  assert.ok(Math.abs(across - CORNER_SIZE_PX) <= 12, `about 96px: ${across.toFixed(1)}px`)
  // Pixels only: the text size setting (root font size) does not change the orb.
  assert.ok(!/rem|em\b|var\(--text/.test(orb + corner))
})

test('the corner orb takes no taps and, at 320px and at every text size, stays clear of the first step\'s controls', () => {
  const css = readFileSync('src/features/onboarding/onboarding.css', 'utf8')
  // The header is at least as tall as the corner orb with its gaps, at every text size (gigantic included).
  const min = css.match(/:root \.phone\.phone--backdrop \.wave-header \{\s*min-height: calc\(var\(--safe-top\) \+ (\d+)px \+ (\d+)px \+ (\d+)px\);/)
  assert.ok(min, 'header min-height rule')
  const headerMin = Number(min[1]) + Number(min[2]) + Number(min[3])
  const orbBottom = CORNER_INSET_PX + CORNER_SIZE_PX
  assert.ok(orbBottom <= headerMin, `orb bottom ${orbBottom}px within the header (${headerMin}px, below the safe area)`)
  // Taller content at the largest text starts at the top instead of being pushed above it.
  assert.match(css, /\.onboarding-voice \{[^}]*justify-content: safe center;/)
  // Its specificity beats the gigantic-text rule (:root[data-text-size='gigantic'] .wave-header, 0-3-0).
  assert.match(css, /:root \.phone\.phone--backdrop \.wave-header/)

  // At 320px the orb's square sits at the right edge: x from 220 to 316. The first step's buttons, heading,
  // question and caption are in the body, which starts below the header, so none can be under it.
  const left = 320 - CORNER_INSET_PX - CORNER_SIZE_PX
  assert.equal(left, 220)
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  const voice = screen.slice(screen.indexOf('<MobileShell key="voice"'), screen.indexOf('</MobileShell>', screen.indexOf('<MobileShell key="voice"')))
  assert.match(voice, /backdrop=\{backdrop\}/)
  assert.ok(!/header=/.test(voice.split('>')[0]), 'the voice step has no back button or header controls on the right')

  // Paint order: the backdrop comes after the header and before the body, and the title and bottom bar are lifted over it.
  const shell = readFileSync('src/components/layout/MobileShell.tsx', 'utf8')
  assert.ok(shell.indexOf('<WaveHeader') < shell.indexOf('{backdrop}'))
  assert.ok(shell.indexOf('{backdrop}') < shell.indexOf('className="phone__middle"'))
  assert.match(css, /\.phone--backdrop > \.phone__title,\s*\.phone--backdrop > \.bottom-bar \{\s*position: relative;/)
  const layout = readFileSync('src/components/layout/layout.css', 'utf8')
  assert.match(layout, /\.phone__middle \{\s*position: relative;/)
})

test('the orb stays on every step: voice, sight, describe and blocks', () => {
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  assert.equal(screen.match(/<MobileShell/g)!.length, 3, 'voice, blocks, and the shared sight/describe screen')
  assert.equal(screen.match(/backdrop=\{backdrop\}/g)!.length, 3)
  // A button answering without the greeting sends the orb to the corner, where it stays.
  const { orb } = setup()
  orb.skip()
  assert.deepEqual([orb.view.place, orb.view.spawned, orb.view.shown], ['corner', true, true])
  assert.match(screen, /introMs=\{orbView\.spawned \? 0 : SPAWN_MS\}/)
})

test('removed after the profile is saved, and not before', () => {
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  const finish = screen.slice(screen.indexOf('function finish()'), screen.indexOf('\n  }\n', screen.indexOf('function finish()')))
  const save = finish.indexOf('saveProfile(')
  const remove = finish.indexOf('orbRef.current?.remove()')
  assert.ok(save > 0 && remove > save, 'remove() comes after saveProfile()')
  assert.equal(screen.match(/orbRef\.current\?\.remove\(\)/g)!.length, 1, 'nowhere else')

  const { orb, time } = setup()
  assert.equal(orb.view.shown, true)
  orb.remove()
  assert.equal(orb.view.shown, false)
  assert.equal(time.pending(), 0, 'no timer left')
  assert.match(screen, /const backdrop = orbView\.shown \? \(/)
})

test('the orb is aria-hidden, never a live region, and adds nothing focusable', () => {
  const orb = readFileSync('src/components/visual/EssenceOrb.tsx', 'utf8')
  assert.match(orb, /<div ref=\{boxRef\} className=\{.*\} aria-hidden="true">/)
  assert.ok(!/aria-live|role=|tabIndex/.test(orb))
  const screen = readFileSync('src/features/onboarding/OnboardingScreen.tsx', 'utf8')
  const backdrop = screen.slice(screen.indexOf('const backdrop ='), screen.indexOf(') : undefined', screen.indexOf('const backdrop =')))
  assert.ok(!/aria-live|role=|tabIndex|onClick/.test(backdrop))
  assert.match(backdrop, /transparent/)
})
