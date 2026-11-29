// Which blocks a view of the demo card shows. Pure module (type-only import) so node:test can run it.

import type { ReaderBlock, ReaderUnit } from './leafletDemo'

/** The easy-interaction view uses a unit's simplified version (easyBlocks) when it has one; the detailed view never does. */
export function blocksFor(unit: Pick<ReaderUnit, 'blocks' | 'easyBlocks'>, easy: boolean): ReaderBlock[] {
  return easy && unit.easyBlocks ? unit.easyBlocks : unit.blocks
}
