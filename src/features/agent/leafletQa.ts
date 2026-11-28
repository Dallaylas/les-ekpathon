// Answers a question from leaflet text only: finds the leaflet sentences that
// share the most keywords with the question. No outside knowledge. Pure
// module (explicit .ts imports) so node:test can run it.

import { sentences, stripAccents } from '../medicines/text.ts'
import type { LeafletDoc } from '../medicines/leaflet'

export const NOT_COVERED = 'not_covered_by_leaflet'

export interface LeafletMatch {
  section: string
  sentence: string
}

/** Common Greek words that say nothing about the topic. */
const STOPWORDS = new Set(
  [
    'και', 'για', 'απο', 'στο', 'στη', 'στην', 'στον', 'στα', 'στις', 'στουσ', 'του', 'τησ', 'των',
    'τον', 'την', 'τουσ', 'τισ', 'ενα', 'μια', 'ειναι', 'εχει', 'εχω', 'μπορω', 'μπορει', 'πρεπει',
    'οταν', 'πωσ', 'ποιο', 'ποια', 'ποιοσ', 'τι', 'να', 'θα', 'με', 'σε', 'αν', 'μου', 'σου', 'μασ',
    'αυτο', 'αυτα', 'αυτη', 'φαρμακο', 'φαρμακα', 'φαρμακου', 'χαπι', 'χαπια', 'λεει', 'γραφει',
    'φυλλο', 'οδηγιων', 'οδηγιεσ', 'παιρνω', 'παρω', 'πινω', 'κανει', 'κανω', 'ειπε', 'θελω',
    'ξερω', 'ξερεισ', 'ποτε', 'γιατι', 'μετα', 'πριν', 'ολα', 'κατι', 'πολυ', 'λιγο', 'δεν', 'μην',
  ],
)

function normalize(text: string): string {
  return stripAccents(text.toLowerCase()).replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}\s]/gu, ' ')
}

/**
 * Greek inflects heavily ("αλκοόλ", "οινόπνευμα"; "οδηγώ", "οδήγηση"), so a
 * keyword matches by its stem: the word minus its last two letters, at
 * least 4 letters long.
 */
export function keywordStems(question: string): string[] {
  const words = normalize(question).split(/\s+/).filter((w) => w.length >= 4 && !STOPWORDS.has(w))
  return [...new Set(words.map((w) => (w.length > 5 ? w.slice(0, w.length - 2) : w)))]
}

/**
 * Up to `limit` sentences from leaflet sections 1–7 that contain the most
 * question keywords, in leaflet order. NOT_COVERED when none match.
 */
export function matchLeaflet(
  doc: LeafletDoc,
  question: string,
  limit = 5,
): LeafletMatch[] | typeof NOT_COVERED {
  const stems = keywordStems(question)
  if (stems.length === 0) return NOT_COVERED

  const scored: (LeafletMatch & { score: number; order: number })[] = []
  let order = 0
  for (const section of doc.sections) {
    if (!/^[1-7]$/.test(section.number)) continue
    for (const sentence of sentences(section.text)) {
      const text = normalize(sentence)
      const score = stems.filter((stem) => text.includes(stem)).length
      if (score > 0) scored.push({ section: section.number, sentence, score, order: order++ })
      else order++
    }
  }
  if (scored.length === 0) return NOT_COVERED

  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .sort((a, b) => a.order - b.order)
    .map(({ section, sentence }) => ({ section, sentence }))
}
