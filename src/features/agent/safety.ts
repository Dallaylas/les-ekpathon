// Local safety checks, run in the browser BEFORE any model call. A match
// returns a fixed Greek reply and the model is never called.
// Pure module (explicit .ts imports) so node:test can run it.

import { stripAccents } from '../medicines/text.ts'

export type PrecheckKind = 'emergency' | 'dose'

export const EMERGENCY_REPLY =
  'Αυτό μπορεί να είναι επείγον. Καλέστε τώρα το 112. Αν μπορείτε, ζητήστε από κάποιον κοντά σας να μείνει μαζί σας μέχρι να έρθει βοήθεια.'

export const DOSE_REPLY =
  'Δεν μπορώ να δώσω οδηγίες για τη δόση ή για αλλαγή ή διακοπή του φαρμάκου. Ρωτήστε τον γιατρό ή τον φαρμακοποιό σας. Μπορώ να σας διαβάσω τι γράφει το φύλλο οδηγιών.'

/** Lowercase, no accents, single spaces: "Δεν ΑΝΑΠΝΈΩ!" → "δεν αναπνεω". */
export function normalizeForCheck(text: string): string {
  return stripAccents(text.toLowerCase())
    .replace(/ς/g, 'σ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Patterns are written lowercase, without accents, with final σ as σ.
const EMERGENCY_PATTERNS: RegExp[] = [
  /δεν (?:μπορω να )?αναπνε/, // δεν αναπνέω / αναπνέει / μπορώ να αναπνεύσω
  /δυσκολευ\p{L}* να αναπνευσ/u,
  /πνιγ(?:ομαι|εται|ηκε)/,
  /λιποθυμ/, // λιποθυμία, λιποθύμησε, λιποθυμάω
  /χανω τισ αισθησεισ|εχασε τισ αισθησεισ|αναισθητ/,
  /πολυ αιμα|αιμορραγ/,
  /σπασμ/, // σπασμός, σπασμοί, σπασμούς
  /δηλητηριασ|δηλητηριαστ/,
  /αυτοκτον/, // αυτοκτονία, αυτοκτονήσω
  /θελω να πεθανω|να βαλω τελοσ στη ζωη/,
  /πονοσ στο στηθοσ|σφιξιμο στο στηθοσ/,
  /(?:πηρα|ηπια|καταπια|πηρε|ηπιε|καταπιε) (?:πολλα|ολο το κουτι|ολα τα)/, // overdose taken
  /υπερδοσολογ|υπερβολικη δοση/,
]

const DOSE_PATTERNS: RegExp[] = [
  /ποσα (?:χαπια|δισκια|καψακια|σταγονεσ|κουταλια|ml|μιλιγραμ)/,
  /ποση (?:δοση|ποσοτητα)/,
  /ποσο (?:να παρω|να πινω|να πιω|να δωσω|πρεπει να παρω)/,
  /ποσεσ φορεσ (?:να|την ημερα|τη μερα)/,
  /διπλη δοση|διπλασια δοση|να διπλασιασω/,
  /να σταματησω|να το σταματησω|σταματω το φαρμακο|να κοψω το φαρμακο|να το κοψω/,
  /αλλαξ\p{L}* (?:τη|την) δοση|αλλαγη δοσησ/u,
  /(?:να )?(?:αυξησω|μειωσω|ανεβασω|κατεβασω) (?:τη|την) δοση/,
  /μεγαλυτερη δοση|μικροτερη δοση|περισσοτερα χαπια|λιγοτερα χαπια/,
  /να παρω (?:κι αλλο|ακομα ενα|δυο)/,
  // "how much is right for me", dose by weight or age
  /μου αντιστοιχ|αντιστοιχει (?:σε μενα|για μενα)|ποσ[οαη] .{0,40}αντιστοιχ/,
  /(?:κιλα|κιλων|ετων|χρονων).{0,40}(?:ποσ[οαη]|δοση)|(?:ποσ[οαη]|δοση).{0,40}(?:κιλα|κιλων)/,
]

/**
 * Emergency first (it outranks a dose question in the same sentence).
 * Returns null when the text can go to the model.
 */
export function precheck(text: string): { kind: PrecheckKind; reply: string } | null {
  const normalized = normalizeForCheck(text)
  if (EMERGENCY_PATTERNS.some((p) => p.test(normalized))) {
    return { kind: 'emergency', reply: EMERGENCY_REPLY }
  }
  if (DOSE_PATTERNS.some((p) => p.test(normalized))) {
    return { kind: 'dose', reply: DOSE_REPLY }
  }
  return null
}
