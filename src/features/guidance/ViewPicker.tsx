import { useEffect, useId, useRef, type ReactNode } from 'react'
import { reducedMotion } from '../../lib/motion'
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

export function ViewPicker({ view, onSelect, focusSummary = false }: {
  view: ReaderViewId
  onSelect: (view: ReaderViewId) => void
  focusSummary?: boolean
}) {
  const picker = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  const selectedLabel = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | undefined>(undefined)
  const labelId = useId()
  const selectedId = useId()

  const current = VIEWS.find((option) => option.id === view) ?? VIEWS[0]

  useEffect(() => {
    if (focusSummary) summary.current?.focus({ preventScroll: true })
  }, [focusSummary])

  function select(option: ReaderViewId) {
    onSelect(option)
    if (picker.current) picker.current.open = false
    summary.current?.focus()
    animation.current?.cancel()
    if (!reducedMotion()) {
      animation.current = selectedLabel.current?.animate?.(
        [{ filter: 'blur(4px)', opacity: 0.6, transform: 'translateY(4px)' },
          { filter: 'blur(0)', opacity: 1, transform: 'translateY(0)' }],
        { duration: 220, easing: 'ease-out' },
      )
    }
  }

  return (
    <div className="reader-view">
      <span className="reader-view__label" id={labelId}>Τρόπος προβολής</span>
      <details ref={picker} className="reader-view__picker">
        <summary ref={summary} aria-labelledby={`${labelId} ${selectedId}`}>
          <span ref={selectedLabel} id={selectedId}>{current.label}</span>
          <span className="reader-view__sign" aria-hidden="true" />
        </summary>
        <ReaderFold>
          <fieldset aria-labelledby={labelId}>
            {VIEWS.map((option) => {
              const optionId = `${labelId}-${option.id}`
              const descriptionId = `${optionId}-description`
              const noteId = `${optionId}-note`
              const note = 'note' in option ? option.note : null

              return (
                <label key={option.id} className="reader-view__option">
                  <input
                    type="radio"
                    name={labelId}
                    value={option.id}
                    checked={view === option.id}
                    aria-labelledby={optionId}
                    aria-describedby={note ? `${descriptionId} ${noteId}` : descriptionId}
                    onClick={() => {
                      if (view === option.id) select(option.id)
                    }}
                    onChange={() => select(option.id)}
                  />
                  <LeafletReaderIcon name={option.icon} compact />
                  <span className="reader-view__option-copy">
                    <strong id={optionId}>
                      {option.label}{' '}
                      <span className="reader-view__translation" lang="en">({option.englishLabel})</span>
                    </strong>
                    <span id={descriptionId} className="reader-view__recommendation">
                      Προτείνεται για {option.recommendedFor}
                    </span>
                    {note && <span id={noteId} className="reader-view__recommendation reader-view__note">{note}</span>}
                  </span>
                </label>
              )
            })}
          </fieldset>
        </ReaderFold>
      </details>
    </div>
  )
}

export function ReaderFold({ children }: { children: ReactNode }) {
  return (
    <div className="reader-fold">
      <div className="reader-fold__content">{children}</div>
    </div>
  )
}
