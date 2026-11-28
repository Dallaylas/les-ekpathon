// The browser side of voice control: reads the actions the current screen
// registered (data-voice-id + data-voice-label, optional data-voice-kind and
// data-voice-destructive), and carries out a command that screenActions.ts
// has already checked. Only visible, enabled elements count, and never the
// assistant's own panel.

import { navigate, navigateBack } from '../../routing/useRoute'
import type { ActionKind, ScreenAction, ScreenCommand } from './screenActions'

const KINDS: readonly ActionKind[] = ['button', 'link', 'field', 'tab', 'switch']

function kindOf(el: HTMLElement): ActionKind {
  const declared = el.dataset.voiceKind as ActionKind | undefined
  if (declared && KINDS.includes(declared)) return declared
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) return 'switch'
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return 'field'
  if (el.getAttribute('role') === 'tab') return 'tab'
  if (el instanceof HTMLAnchorElement) return 'link'
  return 'button'
}

function usable(el: HTMLElement): boolean {
  if (el.closest('.assistant-layer')) return false
  if ((el as HTMLButtonElement).disabled) return false
  // A switch input is drawn hidden-ish but its row is visible.
  const box = (el.closest('label') ?? el).getBoundingClientRect()
  return box.width > 0 && box.height > 0
}

function elements(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[data-voice-id][data-voice-label]')].filter(usable)
}

/** The actions on screen now: ids and short labels only. The first of a repeated id wins. */
export function screenActions(root: ParentNode = document): ScreenAction[] {
  const seen = new Set<string>()
  const out: ScreenAction[] = []
  for (const el of elements(root)) {
    const id = el.dataset.voiceId!
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      label: el.dataset.voiceLabel!,
      kind: kindOf(el),
      ...(el.dataset.voiceDestructive !== undefined ? { destructive: true } : {}),
    })
  }
  return out
}

/** Types into a React-controlled field: the native setter, then an input event React listens to. */
function fillField(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.focus()
}

function scrollScreen(direction: 'up' | 'down') {
  const body = document.querySelector<HTMLElement>('.phone__body--scroll') ?? document.scrollingElement
  if (!body) return
  const step = Math.round((body as HTMLElement).clientHeight * 0.8) || 400
  body.scrollBy({ top: direction === 'down' ? step : -step, behavior: 'smooth' })
}

/** A close button on screen (a sheet or dialog), if any: tapped by "κλείσε" before the assistant panel. */
const CLOSE_IDS = ['close', 'dosage-close']

/**
 * Carries out a checked command. `closeAssistant` closes the bubble's panel
 * when "κλείσε" finds nothing else to close. Returns false when the element
 * has gone in the meantime (nothing is done).
 */
export function performCommand(command: ScreenCommand, { closeAssistant }: { closeAssistant?: () => void } = {}): boolean {
  const find = (id: string) => elements().find((el) => el.dataset.voiceId === id)
  switch (command.type) {
    case 'tap': {
      const el = find(command.id)
      if (!el) return false
      if (kindOf(el) === 'field') el.focus()
      else el.click()
      return true
    }
    case 'fill': {
      const el = find(command.id)
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false
      fillField(el, command.value)
      return true
    }
    case 'open':
      navigate(command.route)
      return true
    case 'back': {
      // The screen's own back button first: it knows its inner steps (e.g. search → scan).
      const el = find('back')
      if (el) el.click()
      else navigateBack()
      return true
    }
    case 'scroll':
      scrollScreen(command.direction)
      return true
    case 'close': {
      const el = CLOSE_IDS.map(find).find(Boolean)
      if (el) el.click()
      else closeAssistant?.()
      return true
    }
  }
}
