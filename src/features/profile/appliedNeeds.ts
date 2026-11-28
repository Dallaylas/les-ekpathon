// Which profile needs change how the app looks. Pure module so node:test can run it.

import type { Profile } from '../../types'

/**
 * The needs applied to the screen. For users who cannot see (voice help in
 * blind mode), the vision need stays recorded in the profile but does not
 * scale the text: it stays at the base size.
 */
export function appliedNeeds(profile: Profile | null, { blind = false }: { blind?: boolean } = {}): Profile['needs'] {
  const needs = { ...(profile?.needs ?? {}) }
  if (blind) delete needs.vision
  return needs
}
