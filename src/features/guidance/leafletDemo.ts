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

export async function loadLeafletDemo(barcode: string) {
  const folder = `../../data/leaflet-demos/${barcode}`
  if (!hasLeafletDemo(barcode)) return null
  const [demo, source] = await Promise.all([demos[`${folder}/index.json`](), leaflets[`${folder}/leaflet.md`]()])
  return { demo, source }
}
