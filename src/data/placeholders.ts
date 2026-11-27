// Static placeholder content for the skeleton. Nothing here is medical
// information: replace it with real data sources when features are built.
import type { NeedOption, Option, SampleMedication, ScanOption } from '../types'

// --- Profile step -----------------------------------------------------------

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

export const PRESETS: readonly Option[] = [
  { id: 'low-vision', label: 'Χαμηλή όραση' },
  { id: 'older-adult', label: 'Ηλικιωμένος χρήστης' },
  { id: 'cognitive', label: 'Γνωστικές δυσκολίες' },
  { id: 'none', label: 'Χωρίς ειδικές ανάγκες' },
]

// --- Medication step --------------------------------------------------------

export const SAMPLE_MEDICATIONS: readonly SampleMedication[] = [
  { id: 'demo-a', name: 'Φάρμακο επίδειξης Α', strength: '500 mg', form: 'Δισκία' },
  { id: 'demo-b', name: 'Φάρμακο επίδειξης Β', strength: '20 mg', form: 'Καψάκια' },
  { id: 'demo-c', name: 'Φάρμακο επίδειξης Γ', strength: '5 ml', form: 'Σιρόπι' },
]

export const SCAN_OPTIONS: readonly ScanOption[] = [
  { id: 'camera', label: 'Κάμερα', description: 'Φωτογραφίστε το φύλλο οδηγιών' },
  { id: 'upload', label: 'Ανέβασμα', description: 'Επιλέξτε φωτογραφία ή PDF' },
  { id: 'demo', label: 'Επίδειξη', description: 'Χρήση δείγματος φύλλου οδηγιών' },
]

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

// --- Guidance card step -----------------------------------------------------

export const CARD_MODES: readonly Option[] = [
  { id: 'simple', label: 'Απλή' },
  { id: 'detailed', label: 'Αναλυτική' },
]

export const CARD_PLACEHOLDER = {
  medication: '[Όνομα φαρμάκου] · [περιεκτικότητα]',
  schedule: [
    { slot: 'Πρωί', dose: '[δόση]', meal: '[σχέση με το φαγητό]' },
    { slot: 'Βράδυ', dose: '[δόση]', meal: '[σχέση με το φαγητό]' },
  ],
  duration: '[διάρκεια θεραπείας]',
  instructions: [
    '[Απλή οδηγία 1 από το φύλλο οδηγιών]',
    '[Απλή οδηγία 2 από το φύλλο οδηγιών]',
    '[Απλή οδηγία 3 από το φύλλο οδηγιών]',
  ],
  safety: [
    '[Σημαντική προειδοποίηση 1]',
    '[Σημαντική προειδοποίηση 2]',
    '[Πότε να ζητήσετε αμέσως βοήθεια]',
  ],
} as const
