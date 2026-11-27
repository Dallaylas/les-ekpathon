// Fixed app content: profile options and form choices. Medicine data comes
// from public/data/medicines/ (see src/features/medicines/).
import type { NeedOption, Option, Preset } from '../types'

// --- Profile ----------------------------------------------------------------

export const NEED_OPTIONS: readonly NeedOption[] = [
  { id: 'vision', label: 'Όραση', description: 'Δυσκολία στην ανάγνωση μικρών γραμμάτων' },
  { id: 'hearing', label: 'Ακοή', description: 'Δυσκολία στο να ακούει προφορικές οδηγίες' },
  { id: 'comprehension', label: 'Κατανόηση κειμένου', description: 'Δυσκολία με σύνθετες ή ιατρικές λέξεις' },
  { id: 'memory', label: 'Μνήμη', description: 'Δυσκολία να θυμάται ώρες και δόσεις' },
  { id: 'attention', label: 'Προσοχή', description: 'Δυσκολία συγκέντρωσης σε μεγάλα κείμενα' },
  { id: 'dexterity', label: 'Λεπτή κινητικότητα', description: 'Δυσκολία με συσκευασίες και μικρά δισκία' },
]

export const INTENSITY_LEVELS: readonly Option[] = [
  { id: '1', label: '1' },
  { id: '2', label: '2' },
  { id: '3', label: '3' },
]

export const INTENSITY_LEGEND = '1 = ήπια · 2 = μέτρια · 3 = έντονη'

/** Starting points only: the user adjusts each need afterwards. Placeholder values. */
export const PRESETS: readonly Preset[] = [
  { id: 'low-vision', label: 'Χαμηλή όραση', profile: { needs: { vision: 3 } } },
  {
    id: 'older-adult',
    label: 'Ηλικιωμένος χρήστης',
    profile: { needs: { vision: 2, hearing: 2, memory: 2, dexterity: 2 } },
  },
  {
    id: 'cognitive',
    label: 'Γνωστικές δυσκολίες',
    profile: { needs: { comprehension: 3, memory: 2, attention: 2 } },
  },
  { id: 'none', label: 'Χωρίς ειδικές ανάγκες', profile: { needs: {} } },
]

// --- Dosage form ------------------------------------------------------------

export const TIME_SLOTS: readonly Option[] = [
  { id: 'morning', label: 'Πρωί' },
  { id: 'noon', label: 'Μεσημέρι' },
  { id: 'evening', label: 'Βράδυ' },
  { id: 'night', label: 'Νύχτα' },
]

export const MEAL_RELATIONS: readonly Option[] = [
  { id: 'before', label: 'Πριν το φαγητό' },
  { id: 'with', label: 'Με το φαγητό' },
  { id: 'after', label: 'Μετά το φαγητό' },
  { id: 'any', label: 'Ανεξάρτητα' },
]

export const DURATION_UNITS: readonly Option[] = [
  { id: 'days', label: 'Ημέρες' },
  { id: 'weeks', label: 'Εβδομάδες' },
  { id: 'months', label: 'Μήνες' },
]

// --- Questions after adding a medicine (PLACEHOLDERS) ------------------------
// Asked after the dosage, saved with the medicine, shown on its card. Replace
// them with the real questions; nothing else in the app depends on their ids.

export interface MedicineQuestion {
  id: string
  label: string
  type: 'text' | 'choice'
  placeholder?: string
  options?: readonly Option[]
}

export const MEDICINE_QUESTIONS: readonly MedicineQuestion[] = [
  {
    id: 'reason',
    label: 'Για ποιο λόγο το παίρνετε;',
    type: 'text',
    placeholder: 'π.χ. για την πίεση',
  },
  {
    id: 'prescriber',
    label: 'Ποιος γιατρός σας το έδωσε;',
    type: 'text',
    placeholder: 'π.χ. καρδιολόγος',
  },
  {
    id: 'reminders',
    label: 'Θέλετε υπενθυμίσεις για αυτό το φάρμακο;',
    type: 'choice',
    options: [
      { id: 'yes', label: 'Ναι' },
      { id: 'no', label: 'Όχι' },
    ],
  },
]

// --- Guidance card ----------------------------------------------------------

export const CARD_MODES: readonly Option[] = [
  { id: 'simple', label: 'Απλή' },
  { id: 'detailed', label: 'Αναλυτική' },
]
