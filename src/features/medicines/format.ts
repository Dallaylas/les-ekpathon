import type { Medicine, MedicinePackage } from './types'

const FORMS: Record<string, string> = {
  TAB: 'Δισκία',
  'F.C.TAB': 'Επικαλυμμένα δισκία',
  'PR.TAB': 'Δισκία παρατεταμένης αποδέσμευσης',
  'EF.TAB': 'Αναβράζοντα δισκία',
  'OR.DISP.TA': 'Δισκία που διασπώνται στο στόμα',
  CAPS: 'Καψάκια',
  'SOFT.CAPS': 'Μαλακά καψάκια',
  'GR.CAP': 'Γαστροανθεκτικά καψάκια',
  SUPP: 'Υπόθετα',
  SYR: 'Σιρόπι',
  'ORAL.SOL': 'Πόσιμο διάλυμα',
  'PD.ORA.SUS': 'Σκόνη για πόσιμο εναιώρημα',
  'INJ.SOL': 'Ενέσιμο διάλυμα',
  'AER.MD.INH': 'Εισπνεόμενο αερόλυμα',
  'PD.INH.MD': 'Σκόνη για εισπνοή',
}

export function formLabel(form: string): string {
  return FORMS[form] ?? form
}

/** "500MG/TAB ΒΤΧ20(BLIST2X10)" → "500MG/TAB": the strength without packaging text. */
export function strengthCode(strength: string): string {
  const match = strength.match(
    /^\(?[\d.,+\s]+\)?\s?(?:MG|MCG|μg|G|ML|IU)(?:\/\s?\d*\s?(?:TAB|CAP|SUPP?|ML|DOSE|AMP))?/i,
  )
  return (match ? match[0] : strength).replace(/\s+/g, '').toUpperCase()
}

/** "500MG/TAB" → "500 mg", "0,5MG/ML" → "0,5 mg/ml", "200MCG/DOSE" → "200 mcg ανά δόση". */
export function strengthLabel(strength: string): string {
  const code = strengthCode(strength)
  return code
    .replace(/\/(TAB|CAP|SUPP?|AMP)$/i, '')
    .replace(/\/DOSE$/i, ' ανά δόση')
    .replace(/(MCG|ΜG|MG|G|ML|IU)/gi, (unit) => ` ${unit.toLowerCase().replace('μg', 'mcg')}`)
    .replace(/ \//g, '/')
    .replace(/\/(\d*) ?ml/gi, '/$1ml')
    .trim()
}

/** e.g. "500 mg · Δισκία" */
export function packageLabel(pkg: MedicinePackage): string {
  return `${strengthLabel(pkg.strength)} · ${formLabel(pkg.form)}`
}

/**
 * One package per form and strength, for the "which one" choice. Prefers a
 * package still on the market and with a barcode as the representative.
 */
export function packageOptions(medicine: Medicine): MedicinePackage[] {
  const byKey = new Map<string, MedicinePackage>()
  const rank = (p: MedicinePackage) => (p.market_status.is_discontinued ? 0 : 2) + (p.barcode ? 1 : 0)
  for (const pkg of medicine.packages) {
    const key = `${pkg.form}|${strengthCode(pkg.strength)}`
    const current = byKey.get(key)
    if (!current || rank(pkg) > rank(current)) byKey.set(key, pkg)
  }
  return [...byKey.values()]
}

export function sameOption(a: MedicinePackage, b: MedicinePackage): boolean {
  return a.form === b.form && strengthCode(a.strength) === strengthCode(b.strength)
}

/**
 * Active substance(s) for display, e.g. "Paracetamol", "Amoxicillin + Clavulanic Acid".
 * The catalog lists several spellings per brand ("METFORMIN", "METFORMIN
 * HYDROCHLORIDE"; "AMOXICILLIN:CLAVULANIC ACID" for combinations).
 */
export function substanceLabel(medicine: Medicine): string {
  const combos = medicine.substances.filter((s) => s.includes(':'))
  const name = combos.length
    ? combos.reduce((a, b) => (b.length > a.length ? b : a))
    : medicine.substances.reduce((a, b) => (b.length < a.length ? b : a))
  return name
    .split(':')
    .map((part) =>
      part
        .trim()
        .toLowerCase()
        .replace(/(^|\s)(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase()),
    )
    .join(' + ')
}
