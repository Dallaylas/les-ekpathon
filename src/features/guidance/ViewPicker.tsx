import { useId, useRef, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import '../../components/ui/rowButton.css'
import { LeafletReaderIcon } from './LeafletReaderIcon'
import type { ReaderViewId } from './readerView'
import './readerControls.css'

const VIEWS = [
  {
    id: 'easy-read',
    label: 'Κείμενο σε Απλή Μορφή',
    englishLabel: 'Easy to Read',
    icon: 'book',
    recommendedFor: 'άτομα με δυσλεξία, ΔΕΠΥ ή δυσκολίες κατανόησης και άτομα στο φάσμα του αυτισμού.',
  },
  {
    id: 'audio',
    label: 'Αναγνώστης Οθόνης',
    englishLabel: 'Audio First',
    icon: 'headphones',
    recommendedFor: 'άτομα με τύφλωση, χαμηλή όραση ή αναγνωστικές δυσκολίες.',
  },
  {
    id: 'enhanced-visibility',
    label: 'Υψηλή Αντίθεση',
    englishLabel: 'Enhanced Visibility',
    icon: 'eye',
    recommendedFor: 'άτομα με χαμηλή όραση ή αχρωματοψία και άτομα μεγαλύτερης ηλικίας.',
  },
  {
    id: 'easy-interaction',
    label: 'Ευκολία Χειρισμού',
    englishLabel: 'Easy Interaction',
    icon: 'hand',
    recommendedFor: 'άτομα με κινητική αναπηρία, τρόμο στα χέρια ή περιορισμένη κινητικότητα.',
    note: 'Βασισμένο στις αρχές του WCAG 2.5.5 για μεγαλύτερους στόχους αφής.',
  },
] as const

export function ViewPicker({ view, onSelect, onReset }: {
  view: ReaderViewId
  onSelect: (view: ReaderViewId) => void
  onReset?: () => void
}) {
  const labelId = useId()
  const heading = useRef<HTMLHeadingElement>(null)

  return (
    <section className="reader-view" aria-labelledby={labelId}>
      <h2 id={labelId} ref={heading} tabIndex={-1}>Τρόπος προβολής</h2>
      <fieldset aria-labelledby={labelId}>
        {VIEWS.map((option) => {
          const optionId = `${labelId}-${option.id}`
          const descriptionId = `${optionId}-description`
          const noteId = `${optionId}-note`
          const note = 'note' in option ? option.note : null

          return (
            <label key={option.id} className="row-button reader-view__option">
              <span className="row-button__content">
                <span className="row-button__icon"><LeafletReaderIcon name={option.icon} compact /></span>
                <span className="row-button__text">
                  <strong id={optionId} className="row-button__label">
                    {option.label}{' '}
                    <span className="reader-view__translation" lang="en">({option.englishLabel})</span>
                  </strong>
                  <span id={descriptionId} className="reader-view__recommendation">
                    Προτείνεται για {option.recommendedFor}
                  </span>
                  {note && <span id={noteId} className="reader-view__recommendation">{note}</span>}
                </span>
                <input
                  type="radio"
                  name={labelId}
                  value={option.id}
                  checked={view === option.id}
                  aria-labelledby={optionId}
                  aria-describedby={note ? `${descriptionId} ${noteId}` : descriptionId}
                  onClick={() => {
                    if (view === option.id && !onReset) onSelect(option.id)
                  }}
                  onChange={() => onSelect(option.id)}
                />
              </span>
            </label>
          )
        })}
      </fieldset>
      {onReset && (
        <Button variant="ghost" className="reader-view__reset" onClick={() => {
          heading.current?.focus()
          onReset()
        }}>
          Επαναφορά στην αυτόματη επιλογή
        </Button>
      )}
    </section>
  )
}

export function ReaderFold({ children }: { children: ReactNode }) {
  return (
    <div className="reader-fold">
      <div className="reader-fold__content">{children}</div>
    </div>
  )
}
