// Shape of public/data/medicines/medicines.json (built by scripts/build-medicines.mjs).
// Only the fields the app uses are typed; the file holds more.

export interface MedicinePackage {
  drug_id: string
  /** EAN-13 printed on the pack (Greek codes start with 280). Null for some packages. */
  barcode: string | null
  /** Pharmaceutical form code, e.g. TAB, F.C.TAB, CAPS. */
  form: string
  /** Strength, sometimes followed by packaging text, e.g. "500MG/TAB ΒΤΧ20(...)". */
  strength: string
  packaging: string | null
  route?: string | null
  market_status: {
    is_discontinued: boolean
    is_reimbursed?: boolean | null
  }
}

export interface Medicine {
  id: string
  brand: string
  aliases?: string[]
  substances: string[]
  primary_atc: string
  mahs: string[]
  has_pil: boolean
  /** Path of the Greek document file, relative to the data folder. */
  leaflet: string
  packages: MedicinePackage[]
}

export interface MedicineDb {
  source_url: string
  license: string
  attribution: string
  count: number
  medicines: Medicine[]
}

/** The medicine the user is working with, and the exact package (form and strength). */
export interface Selection {
  medicine: Medicine
  pkg: MedicinePackage
  /** How it was chosen: from the barcode or from search. */
  via: 'barcode' | 'search'
}
