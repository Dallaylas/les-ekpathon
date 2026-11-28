import type { ReaderIconName } from './LeafletReaderIcon'
import type { MedicinePackage } from '../medicines/types'

export type ReaderRow = { icon: ReaderIconName } & ({ text: string } | { lines: string[] })

export type ReaderBlock =
  | { type: 'flow'; rows: ReaderRow[] }
  | { type: 'frequency'; title: string; rows: ReaderRow[] }
  | { type: 'action'; text: string; urgent?: boolean }

export interface ReaderUnit {
  id: string
  title: string
  icon: ReaderIconName
  label: string
  blocks: ReaderBlock[]
  source: string
}

export interface ReaderChapter {
  id: string
  title: string
  icon: ReaderIconName
  units: ReaderUnit[]
}

export interface LeafletDemo {
  brand: string
  substance: string
  formLabel: string
  package: Pick<MedicinePackage, 'form' | 'strength'>
  chapters: ReaderChapter[]
}

const demos = import.meta.glob<LeafletDemo>('../../data/leaflet-demos/*/index.json', { import: 'default' })
const leaflets = import.meta.glob<string>('../../data/leaflet-demos/*/leaflet.md', {
  query: '?raw',
  import: 'default',
})

export function hasLeafletDemo(barcode: string) {
  const folder = `../../data/leaflet-demos/${barcode}`
  return Object.hasOwn(demos, `${folder}/index.json`) && Object.hasOwn(leaflets, `${folder}/leaflet.md`)
}

/** Medicines with a custom page, by database brand: the demo folder (barcode) to open for any of their packages. */
const DEMO_BY_BRAND: Record<string, string> = {
  CONCERTA: '2802571801028',
}

/** The custom page for a chosen medicine, if it has one: its own package's, else its brand's. */
export function leafletDemoFor(brand: string, barcode: string | null | undefined): string | null {
  if (barcode && hasLeafletDemo(barcode)) return barcode
  const demo = DEMO_BY_BRAND[brand]
  return demo && hasLeafletDemo(demo) ? demo : null
}

export async function loadLeafletDemo(barcode: string) {
  const folder = `../../data/leaflet-demos/${barcode}`
  if (!hasLeafletDemo(barcode)) return null
  const [demo, source] = await Promise.all([demos[`${folder}/index.json`](), leaflets[`${folder}/leaflet.md`]()])
  return { demo, source }
}
