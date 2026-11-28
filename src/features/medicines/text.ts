// Plain text helpers for Greek leaflet text. No imports, so they run in
// node:test as well as in the browser.

/** Removes Greek accents one character for one, so string positions stay the same. */
export function stripAccents(text: string): string {
  return text.replace(/[ά-ώΆ-Ώΐΰϊϋ]/g, (c) => c.normalize('NFD')[0])
}

/** The standard first sentence of leaflet section 3, without accents. */
export const SECTION_3_OPENING = /(?:Παντοτε|Παντα|Πρεπει παντοτε|Να παιρνετε παντοτε) /

/** Splits leaflet text into sentences (Greek uses ";" as a question mark). */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^\d+\.\s*/, '')
    .split(/(?<=[.;!·])\s+(?=[«"(]?[\p{Lu}\d•-])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 15)
}
