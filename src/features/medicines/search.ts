import type { Medicine } from './types'

// Brand and substance names are stored in Latin capitals (CONCERTA, METHYLPHENIDATE).
// People may type them in Greek letters ("κονσερτα"), so queries are also
// compared after a simple Greek-to-Latin transliteration.

const DIGRAPHS: [RegExp, string][] = [
  [/^ντ|(?<=\s)ντ/g, 'd'],
  [/^μπ|(?<=\s)μπ/g, 'b'],
  [/ντ/g, 'nt'],
  [/μπ/g, 'mp'],
  [/γκ/g, 'gk'],
  [/ου/g, 'ou'],
  [/ευ/g, 'eu'],
  [/αυ/g, 'au'],
  [/θ/g, 'th'],
  [/χ/g, 'ch'],
  [/ψ/g, 'ps'],
]

const LETTERS: Record<string, string> = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', ι: 'i', κ: 'k', λ: 'l',
  μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y',
  φ: 'f', ω: 'o',
}

/** Lowercase, no accents, letters and digits only. */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function transliterate(text: string): string {
  let out = text
  for (const [pattern, latin] of DIGRAPHS) out = out.replace(pattern, latin)
  return out.replace(/[α-ω]/g, (letter) => LETTERS[letter] ?? letter)
}

/**
 * Sound-alike spellings, so a name heard in Greek letters matches the Latin
 * brand: ι/υ/η are all "i", φ covers ph, a "c" before e/i/y sounds like σ
 * (CONCERTA ≈ κονσέρτα, ARICEPT ≈ άρισεπτ), other "c" like κ, and ντ/νδ
 * inside a word like d (CIRCADIN ≈ σιρκαντίν).
 */
function loose(text: string): string {
  return text
    .replace(/ph/g, 'f')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/y/g, 'i')
    .replace(/n[td]/g, 'd')
}

/** Medicines whose brand or active substance contains the query, brand matches first. */
export function searchMedicines(medicines: readonly Medicine[], query: string): Medicine[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const greek = transliterate(q)
  const forms = [q, greek]
  // Greek endings on Latin names: "παρακεταμόλη" → "parakatamoli" → "parakatamol".
  if (greek !== q && greek.length > 4) forms.push(greek.replace(/[iise]$/, ''))
  const variants = [...new Set(forms.map(loose))]

  const scored = medicines
    .map((medicine) => {
      const names = [medicine.brand, ...(medicine.aliases ?? [])].map((name) => loose(normalize(name)))
      const substances = medicine.substances.map((s) => loose(normalize(s)))
      let score = 0
      for (const v of variants) {
        if (names.some((name) => name.startsWith(v))) score = Math.max(score, 3)
        else if (names.some((name) => name.includes(v))) score = Math.max(score, 2)
        else if (substances.some((s) => s.includes(v))) score = Math.max(score, 1)
      }
      return { medicine, score }
    })
    .filter((entry) => entry.score > 0)

  scored.sort((a, b) => b.score - a.score || a.medicine.brand.localeCompare(b.medicine.brand))
  return scored.map((entry) => entry.medicine)
}

// ---- The full list, before anything is typed ----

/** Greek sorting, ignoring accents and case ("Άλφα" next to "αλφα"). */
const greekOrder = new Intl.Collator('el', { sensitivity: 'base', usage: 'sort' })

/** How many medicines the list shows before a search. */
export const FIRST_COUNT = 5

/**
 * The first medicines in alphabetical order by name (Greek sorting,
 * accent-insensitive), for display only: a sorted copy, the list given is
 * never changed.
 */
export function firstAlphabetical(medicines: readonly Medicine[], count = FIRST_COUNT): Medicine[] {
  return [...medicines].sort((a, b) => greekOrder.compare(a.brand, b.brand) || a.id.localeCompare(b.id)).slice(0, count)
}

/** The list's heading, with the number of medicines in the database. */
export function allMedicinesHeading(total: number): string {
  return `Όλα τα φάρμακα της βάσης (${total})`
}
