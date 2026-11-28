import type { ReaderIconName } from './LeafletReaderIcon'
import type { Medicine, Selection } from '../medicines/types'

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

interface DemoPackage {
  brand: string
  substance: string
  formLabel: string
  form: string
  strength: string
}

const packages = import.meta.glob<DemoPackage>('../../data/leaflet-demos/*/metadata.json', {
  eager: true,
  import: 'default',
})
const demos = import.meta.glob<{ chapters: ReaderChapter[] }>('../../data/leaflet-demos/*/index.json', {
  import: 'default',
})
const leaflets = import.meta.glob<string>('../../data/leaflet-demos/*/leaflet.md', {
  query: '?raw',
  import: 'default',
})

const demoSelections = new Map<string, Selection>()

for (const [path, details] of Object.entries(packages)) {
  const barcode = path.split('/').at(-2)!
  const pkg = {
    drug_id: barcode,
    barcode,
    form: details.form,
    strength: details.strength,
    packaging: null,
    market_status: { is_discontinued: false },
  }
  const medicine: Medicine = {
    id: `leaflet-demo/${barcode}`,
    brand: details.brand,
    substances: [details.substance],
    primary_atc: '',
    mahs: [],
    has_pil: true,
    leaflet: `leaflet-demo/${barcode}`,
    packages: [pkg],
  }
  demoSelections.set(barcode, { medicine, pkg, via: 'barcode' })
}

export const leafletDemoMedicines = Array.from(demoSelections.values(), ({ medicine }) => medicine)

export function findLeafletDemo(barcode: string | null) {
  return barcode ? demoSelections.get(barcode) : undefined
}

export function loadLeafletDemoSource(barcode: string) {
  return leaflets[`../../data/leaflet-demos/${barcode}/leaflet.md`]?.()
}

/** Medicines with a custom page, by database brand: the demo (barcode) used for any of their packages. */
const DEMO_BY_BRAND: Record<string, string> = {
  CONCERTA: '2802571801028',
}

/**
 * The selection to continue with: unchanged if its package already has a
 * custom page (or the brand has none); otherwise the brand's demo package,
 * so choosing Concerta always ends on the custom Concerta page.
 */
export function withLeafletDemo(found: Selection): Selection {
  if (findLeafletDemo(found.pkg.barcode)) return found
  const barcode = DEMO_BY_BRAND[found.medicine.brand]
  return (barcode && findLeafletDemo(barcode)) || found
}

export async function loadLeafletDemo(barcode: string) {
  const folder = `../../data/leaflet-demos/${barcode}`
  const sourceLoader = leaflets[`${folder}/leaflet.md`]
  const demoLoader = demos[`${folder}/index.json`]
  const details = packages[`${folder}/metadata.json`]
  if (!sourceLoader || !demoLoader || !details) return null
  const [{ chapters }, source] = await Promise.all([demoLoader(), sourceLoader()])
  return { chapters, source, details }
}
