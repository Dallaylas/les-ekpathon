// Texts of the "Σάρωση φαρμάκου" screen and when it speaks. Pure module so node:test can run it.

export const SCAN_TITLE = 'Σάρωση φαρμάκου'
export const SCAN_HINT = 'Τοποθετήστε το barcode στο πλαίσιο'
export const ENABLE_CAMERA = 'Ενεργοποίηση κάμερας'
export const SEARCH_LABEL = 'Αναζήτηση με όνομα ή φωνή'

/** Spoken when the screen opens, if voice is on. */
export const SCAN_SPOKEN =
  'Σάρωση φαρμάκου. Τοποθετήστε το barcode στο πλαίσιο της κάμερας, ή πατήστε Αναζήτηση με όνομα για να πληκτρολογήσετε ή να πείτε το όνομα.'

/**
 * Voice is on when sessionStorage has voiceEnabled = "true", or when the user
 * chose voice help (blind or low-vision) at first launch.
 */
export function voiceEnabled(session: Pick<Storage, 'getItem'> | null, assistantMode: string): boolean {
  try {
    if (session?.getItem('voiceEnabled') === 'true') return true
  } catch {
    // storage blocked
  }
  return assistantMode === 'blind' || assistantMode === 'low-vision'
}
