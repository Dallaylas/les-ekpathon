import {
  SECTION_3_OPENING,
  sectionText,
  sentences,
  stripAccents,
  type LeafletDoc,
} from '../medicines/leaflet'

export type CardMode = 'simple' | 'detailed'

export interface CardContent {
  /** What the medicine is for (leaflet section 1). */
  purpose: string[]
  /** How to take it (section 3). */
  howTo: string[]
  /** Warnings picked from sections 2–4 (see pickWarnings). */
  warnings: string[]
}

const LIMITS: Record<CardMode, { purpose: number; howTo: number; warnings: number; chars: number }> = {
  simple: { purpose: 2, howTo: 4, warnings: 4, chars: 260 },
  detailed: { purpose: 4, howTo: 12, warnings: 10, chars: Infinity },
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Section text starts by repeating its heading with no full stop
 * ("3. Πώς να πάρετε το Sintrom Πάντοτε να…"). Drop that lead-in.
 */
function stripLeadIn(text: string, number: string, brand: string): string {
  const name = escapeRegExp(stripAccents(brand.split(/\s/)[0]))
  let out = text.replace(/^\d+\.\s*/, '')

  if (number === '3') {
    // Section 3 opens with the standard sentence "Πάντοτε να παίρνετε…" (or similar).
    const opening = stripAccents(out).search(SECTION_3_OPENING)
    if (opening >= 0 && opening < 160) return out.slice(opening)
  }

  // "Τι είναι το X και ποια είναι η χρήση του", then often "Τι είναι το X" again.
  const plain = () => stripAccents(out)
  let m = plain().match(/^Τι ειναι .{0,80}?χρηση (?:του|της|τους)\s+/i)
  if (m) out = out.slice(m[0].length)
  m = plain().match(new RegExp(`^Τι ειναι (?:το|η|ο|τα) ${name}\\S*\\s+`, 'i'))
  if (m) out = out.slice(m[0].length)
  // Other headings ending in the brand name: "Πώς να φυλάσσετε το X", "Πόσο X πρέπει να πάρετε".
  m = plain().match(new RegExp(`^(?:Πως|Ποσο) .{0,60}?${name}\\S*\\s+`, 'i'))
  if (m) out = out.slice(m[0].length)
  return out
}

/** Sentences of a section, without the heading lead-in or a cut-off last fragment. */
function sectionSentences(doc: LeafletDoc, number: string, brand: string): string[] {
  const list = sentences(stripLeadIn(sectionText(doc, number).replace(/\s+/g, ' '), number, brand))
  // The source sometimes cuts a section mid-sentence ("Διατίθεται σε δισκία των").
  if (list.length && !/[.;!:)»]$/.test(list[list.length - 1])) list.pop()
  return list
}

/** "Contact your doctor at once" style: an action verb near αμέσως/άμεσα. */
const URGENT =
  /(ενημερώστε|επικοινωνήστε|ζητήστε|σταματήστε|απευθυνθείτε|πηγαίνετε|καλέστε|μεταβείτε).{0,60}(αμέσως|άμεσα)|(αμέσως|άμεσα).{0,40}(γιατρ|νοσοκομ|βοήθεια|ιατρική)/i

/**
 * Sentences that tell the reader not to take the medicine ("Μην πάρετε…")
 * or to get help at once. A keyword heuristic, not a complete list: the card
 * says so and offers the whole leaflet.
 */
function pickWarnings(doc: LeafletDoc, brand: string): string[] {
  const dont = sectionSentences(doc, '2', brand).filter((s) => /^μην\s/i.test(s))
  const urgent = ['2', '3', '4']
    .flatMap((n) => sectionSentences(doc, n, brand))
    .filter((s) => URGENT.test(s))
  return [...new Set([...dont, ...urgent])]
}

function shorten(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`
}

export function buildCardContent(doc: LeafletDoc, brand: string, mode: CardMode): CardContent {
  const limit = LIMITS[mode]
  const take = (items: string[], n: number) =>
    items.slice(0, n).map((s) => shorten(s.replace(/\s{2,}/g, ' '), limit.chars))
  return {
    purpose: take(sectionSentences(doc, '1', brand), limit.purpose),
    howTo: take(sectionSentences(doc, '3', brand), limit.howTo),
    warnings: take(pickWarnings(doc, brand), limit.warnings),
  }
}
