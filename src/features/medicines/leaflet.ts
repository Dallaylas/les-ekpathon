import { useEffect, useState } from 'react'
import { loadLeafletDemoSource } from '../guidance/leafletDemo'
import { DATA_URL } from './medicineStore'
import { strengthCode } from './format'
import { SECTION_3_OPENING, sentences, stripAccents } from './text.ts'
import type { MedicinePackage } from './types'

// Reads a brand's document file (public/data/medicines/leaflets/*.md):
//   ## Φύλλο Οδηγιών Χρήσης (ΦΟΧ) — F.C.TAB | 5MG/TAB      one patient leaflet per form/strength
//   > Πηγή: Εθνικός Οργανισμός Φαρμάκων (ΕΟΦ)
//   ### 1. Τι είναι και ποια η χρήση του                  six standard EU sections (+ 7. instructions)
//   ## Περίληψη Χαρακτηριστικών Προϊόντος (ΠΧΠ) — …       SmPC, for professionals
// Section splitting in the source is automatic and not always clean, so the
// card always offers the whole leaflet as well.

export interface LeafletSection {
  /** Leading number of the heading: "1" … "7". */
  number: string
  title: string
  text: string
}

export interface LeafletDoc {
  kind: 'pil' | 'smpc' | 'other'
  /** Text after " — " in the heading, e.g. "F.C.TAB | 5MG/TAB" or the brand name. */
  scope: string
  source: string | null
  sections: LeafletSection[]
}

// Pure text helpers live in text.ts (node-testable); re-exported for existing imports.
export { SECTION_3_OPENING, sentences, stripAccents }

// The numbered headings as they appear inside patient-leaflet text, written
// without accents (the source has "Πως", "ανεπιθυμήτες" and the like).
// Section 7 ("Οδηγίες χρήσης", e.g. for inhalers) exists in some leaflets only.
const PIL_HEADINGS: [string, string][] = [
  ['1', 'Τι ειναι'],
  ['2', 'Τι (?:πρεπει|χρειαζεται) να (?:γνωριζετε|ξερετε)'],
  ['3', 'Πως (?:να )?(?:παρετε|παιρνετε|χρησιμοποιησετε|χρησιμοποιειτε|σας χορηγ|χορηγ)'],
  ['4', 'Πιθανες ανεπιθυμητες'],
  ['5', '(?:Πως (?:να )?(?:φυλασσ|φυλαξετε|φυλαγετε|φυλασετε)|Φυλαξη)'],
  ['6', 'Περιεχομεν'],
  ['7', 'Οδηγιες (?:χρησης|για τη χρηση)'],
]

/** Real sections are longer than this; table-of-contents entries are much closer together. */
const MIN_SECTION = 200

/**
 * The source attaches its "### N." headings to text chunks in the wrong
 * places, but keeps the text in order, and the real headings ("3. Πώς να
 * πάρετε το …") are inside it. Re-split the joined text at the first run of
 * headings 1, 2, 3, 4 (5, 6) that has real text between them: this skips the
 * table of contents, and takes the first leaflet when a file holds several.
 * Keeps the source sections if no such run is found.
 */
function resplitPatientLeaflet(doc: LeafletDoc): LeafletDoc {
  const text = doc.sections.map((s) => s.text).join(' ').replace(/\s+/g, ' ')
  const plain = stripAccents(text)
  const positions = PIL_HEADINGS.map(([number, phrase]) => {
    // Lookbehind instead of \s: a page number can run into a heading ("3.2. Τι πρέπει").
    const pattern = new RegExp(`(?<![\\p{L}\\d])${number}\\.\\s?${phrase}`, 'giu')
    const found = [...plain.matchAll(pattern)].map((m) => m.index)
    if (number !== '3') return found
    // Section 3 is also cited in the text ("δείτε παράγραφο 3. Πώς να πάρετε…").
    // The real heading is followed by the standard "Πάντοτε να παίρνετε…".
    const real = found.filter((i) => SECTION_3_OPENING.test(plain.slice(i, i + 220)))
    return real.length ? real : found
  })

  for (const start of positions[0]) {
    const chain = [start]
    for (let i = 1; i < positions.length; i++) {
      const next = positions[i].find((p) => p > chain[chain.length - 1] + MIN_SECTION)
      if (next === undefined) break
      chain.push(next)
    }
    if (chain.length < 4) continue

    const sections = chain.map((from, i) => {
      const number = PIL_HEADINGS[i][0]
      return {
        number,
        title: doc.sections.find((s) => s.number === number)?.title ?? number,
        // Keeps the heading words: the card strips them.
        text: text.slice(from, chain[i + 1] ?? text.length).trim(),
      }
    })
    return { ...doc, sections }
  }
  return doc
}

export function parseLeaflet(markdown: string): LeafletDoc[] {
  return parseRaw(markdown).map((doc) => (doc.kind === 'pil' ? resplitPatientLeaflet(doc) : doc))
}

function parseRaw(markdown: string): LeafletDoc[] {
  const docs: LeafletDoc[] = []
  let doc: LeafletDoc | null = null
  let section: LeafletSection | null = null

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) {
      const heading = line.slice(3).trim()
      const [title, ...rest] = heading.split(' — ')
      doc = {
        kind: title.startsWith('Φύλλο Οδηγιών Χρήσης')
          ? 'pil'
          : title.startsWith('Περίληψη Χαρακτηριστικών')
            ? 'smpc'
            : 'other',
        scope: rest.join(' — '),
        source: null,
        sections: [],
      }
      docs.push(doc)
      section = null
    } else if (line.startsWith('### ') && doc) {
      const title = line.slice(4).trim()
      section = { number: title.match(/^(\d+)/)?.[1] ?? '', title, text: '' }
      doc.sections.push(section)
    } else if (line.startsWith('> Πηγή:') && doc) {
      doc.source = line.replace('> Πηγή:', '').trim()
    } else if (section && line.trim() && !line.startsWith('> ') && line.trim() !== '---') {
      section.text += (section.text ? '\n' : '') + line.trim()
    }
  }
  return docs
}

/** The patient leaflet that best matches the package's form and strength; else the first one. */
export function pickPatientLeaflet(docs: LeafletDoc[], pkg: Pick<MedicinePackage, 'form' | 'strength'>): LeafletDoc | null {
  const leaflets = docs.filter((d) => d.kind === 'pil' && d.sections.length > 0)
  let best: LeafletDoc | null = null
  let bestScore = -1
  const strength = strengthCode(pkg.strength)
  for (const doc of leaflets) {
    const [formPart] = doc.scope.split('|')
    const scope = doc.scope.replace(/\s+/g, '').toUpperCase()
    const score =
      (formPart.trim().toUpperCase() === pkg.form.toUpperCase() ? 2 : 0) +
      (scope.includes(strength) ? 3 : 0)
    if (score > bestScore) {
      best = doc
      bestScore = score
    }
  }
  return best
}

export function sectionText(doc: LeafletDoc, number: string): string {
  return doc.sections
    .filter((s) => s.number === number)
    .map((s) => s.text)
    .join('\n')
}

// --- Loading ---------------------------------------------------------------

const cache = new Map<string, LeafletDoc[]>()
const pending = new Map<string, Promise<LeafletDoc[]>>()

/** Fetches and parses a leaflet file once per session (used by the card and the voice assistant). */
export function loadLeaflet(path: string): Promise<LeafletDoc[]> {
  const cached = cache.get(path)
  if (cached) return Promise.resolve(cached)
  let request = pending.get(path)
  if (!request) {
    const [folder, file] = path.split('/')
    const source = folder === 'leaflet-demo'
      ? loadLeafletDemoSource(file) ?? Promise.reject(new Error('Unknown leaflet demo'))
      : fetch(`${DATA_URL}${folder}/${encodeURIComponent(file)}`).then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response.text()
        })
    request = source
      .then((markdown) => {
        const docs = parseLeaflet(markdown)
        cache.set(path, docs)
        return docs
      })
      .finally(() => pending.delete(path))
    pending.set(path, request)
  }
  return request
}

export type LeafletState =
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'ready'; docs: LeafletDoc[] }

/** Loads and parses a leaflet file; null path means nothing to load. */
export function useLeaflet(path: string | null): LeafletState {
  const [result, setResult] = useState<{ path: string; docs: LeafletDoc[] | null } | null>(null)

  useEffect(() => {
    if (!path || cache.has(path)) return
    let cancelled = false
    loadLeaflet(path).then(
      (docs) => !cancelled && setResult({ path, docs }),
      () => !cancelled && setResult({ path, docs: null }),
    )
    return () => {
      cancelled = true
    }
  }, [path])

  if (!path) return { status: 'idle' }
  const cached = cache.get(path)
  if (cached) return { status: 'ready', docs: cached }
  if (result?.path === path) return result.docs ? { status: 'ready', docs: result.docs } : { status: 'error' }
  return { status: 'loading' }
}
