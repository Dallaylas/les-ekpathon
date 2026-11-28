// Plain text helpers for Greek leaflet text. No imports, so they run in
// node:test as well as in the browser.

/** Removes Greek accents one character for one, so string positions stay the same. */
export function stripAccents(text: string): string {
  return text.replace(/[ά-ώΆ-Ώΐΰϊϋ]/g, (c) => c.normalize('NFD')[0])
}

/** The standard first sentence of leaflet section 3, without accents. */
export const SECTION_3_OPENING = /(?:Παντοτε|Παντα|Πρεπει παντοτε|Να παιρνετε παντοτε) /

/**
 * End of a sentence: ". ", "; " (Greek question mark), "! " or "· " before the
 * next word, but not after a one-letter abbreviation ("π.χ. 2", "κ.λπ.").
 */
const SENTENCE_END = /(?<![\s.]\p{L})[.;!·](?=\s+[«"(]?[\p{Lu}\d•-])/gu

/**
 * Cuts text.slice(start) to about `size` characters, ending at a sentence
 * boundary so speech never stops mid-sentence. Prefers the last sentence end
 * within `size`; if none is past size/3, takes the first one up to 1.35 ×
 * size; only then falls back to a word boundary. Returns the end index.
 */
export function sentenceChunkEnd(text: string, start: number, size: number): number {
  if (text.length - start <= size) return text.length
  const limit = start + size
  const stretch = start + Math.round(size * 1.35)
  let lastWithin = -1
  let firstAfter = -1
  SENTENCE_END.lastIndex = start
  for (let m = SENTENCE_END.exec(text); m; m = SENTENCE_END.exec(text)) {
    const end = m.index + 1
    if (end <= limit) lastWithin = end
    else {
      if (end <= stretch) firstAfter = end
      break
    }
  }
  if (lastWithin > start + size / 3) return lastWithin
  if (firstAfter !== -1) return firstAfter
  if (lastWithin > start) return lastWithin
  const space = text.lastIndexOf(' ', limit)
  return space > start + size / 2 ? space : limit
}

/** Splits leaflet text into sentences (Greek uses ";" as a question mark). */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^\d+\.\s*/, '')
    .split(/(?<=[.;!·])\s+(?=[«"(]?[\p{Lu}\d•-])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 15)
}
