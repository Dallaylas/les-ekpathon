import type { ReaderIconName } from './LeafletReaderIcon'
import { sameOption } from '../medicines/format'
import type { Medicine, Selection } from '../medicines/types'

export type ReaderRow = { icon: ReaderIconName } & ({ text: string } | { lines: string[] })

export type ReaderBlock =
  | { type: 'flow'; rows: ReaderRow[] }
  | { type: 'frequency'; title: string; rows: ReaderRow[] }
  | { type: 'intro'; text: string }
  | { type: 'action'; text: string; urgent?: boolean }

export interface ReaderUnit {
  id: string
  title: string
  question?: string
  icon: ReaderIconName
  blocks: ReaderBlock[]
  /**
   * A shorter, plain version for the easy-interaction view only (same block
   * types and icons; no frequency numbers). Unset: the easy view shows blocks.
   * The detailed view always shows blocks.
   */
  easyBlocks?: ReaderBlock[]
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
  aliases?: string[]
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
    aliases: details.aliases,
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

/** A curated guide is only valid for the matching brand, form and strength. */
export function leafletDemoForPackage({ medicine, pkg }: Pick<Selection, 'medicine' | 'pkg'>) {
  return Array.from(demoSelections.values()).find((demo) =>
    demo.medicine.brand.toUpperCase() === medicine.brand.toUpperCase() && sameOption(demo.pkg, pkg),
  )
}

/** Keep catalog packages and leaflet paths while adding the demo's search aliases. */
export function mergeLeafletDemoMedicines(catalog: readonly Medicine[]): Medicine[] {
  const medicines = new Map(catalog.map((medicine) => [medicine.brand.toUpperCase(), medicine]))
  for (const demo of leafletDemoMedicines) {
    const brand = demo.brand.toUpperCase()
    const entry = medicines.get(brand)
    medicines.set(brand, entry ? {
      ...entry,
      brand: demo.brand,
      aliases: [...new Set([...(entry.aliases ?? []), ...(demo.aliases ?? [])])],
      substances: [...new Set([...entry.substances, ...demo.substances])],
    } : demo)
  }
  return [...medicines.values()]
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
