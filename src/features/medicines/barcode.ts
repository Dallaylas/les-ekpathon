import type { MedicineDb, Selection } from './types'

const GROUP_SEPARATOR = String.fromCharCode(29)

/**
 * Turns what a scanner read into the 13-digit code stored in the database.
 *
 * Greek medicine packs carry an EAN-13 starting with 280. Also accepted:
 * - GS1 DataMatrix / GS1-128 with a GTIN in AI (01): "01" + 14 digits, or "(01)…"
 * - GTIN-14 with a leading 0, and UPC-A (12 digits): padded/trimmed to 13
 * Returns null when there are no digits.
 */
export function normalizeBarcode(raw: string): string | null {
  // Drop symbology prefixes (]d2, ]C1, ]Q3, ]E0) and GS1 group separators (ASCII 29).
  let value = raw.trim().replace(/^\][A-Za-z]\d/, '').split(GROUP_SEPARATOR).join('')

  const bracketed = value.match(/\(01\)\s*(\d{14})/)
  if (bracketed) value = bracketed[1]
  else if (/^01\d{14}/.test(value) && value.length >= 16) value = value.slice(2, 16)

  const digits = value.replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 14 && digits.startsWith('0')) return digits.slice(1)
  if (digits.length === 12) return `0${digits}`
  return digits
}

/** Finds the package with this barcode, or null if it isn't in the database. */
export function findByBarcode(db: MedicineDb, raw: string): Selection | null {
  const code = normalizeBarcode(raw)
  if (!code) return null
  for (const medicine of db.medicines) {
    const pkg = medicine.packages.find((p) => p.barcode === code)
    if (pkg) return { medicine, pkg, via: 'barcode' }
  }
  return null
}
