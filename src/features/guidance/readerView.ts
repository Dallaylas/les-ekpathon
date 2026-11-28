import type { Profile } from '../../types'

const READER_VIEWS = ['easy-read', 'audio', 'enhanced-visibility', 'easy-interaction'] as const
export type ReaderViewId = typeof READER_VIEWS[number]

export function isReaderViewId(value: unknown): value is ReaderViewId {
  return READER_VIEWS.some((view) => view === value)
}

/** Choose the mode that addresses the highest reported intensity. */
export function defaultReaderView({ needs }: Profile): ReaderViewId {
  const reading = Math.max(needs.comprehension ?? 0, needs.attention ?? 0, needs.memory ?? 0)
  const vision = needs.vision ?? 0
  const dexterity = needs.dexterity ?? 0

  // Ties favor access to the content, then operation of the controls.
  if (vision > 0 && vision >= Math.max(reading, dexterity)) {
    return vision === 3 && !needs.hearing ? 'audio' : 'enhanced-visibility'
  }

  return dexterity > 0 && dexterity >= reading ? 'easy-interaction' : 'easy-read'
}
