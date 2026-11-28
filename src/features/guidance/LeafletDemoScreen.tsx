import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/ui/Icon'
import { navigateBack } from '../../routing/useRoute'
import { strengthLabel } from '../medicines/format'
import { LeafletReaderIcon, type ReaderIconName } from './LeafletReaderIcon'
import { loadLeafletDemo, type ReaderBlock, type ReaderChapter, type ReaderRow, type ReaderUnit } from './leafletDemo'
import './guidance.css'
import './leafletReader.css'

const VIEWS = [
  { id: 'easy-read', label: 'Easy-to-Read & Bionic Focus', icon: 'book' },
  { id: 'step', label: 'Step-by-Step Micro-Cards', icon: 'steps' },
  { id: 'contrast', label: 'High-Contrast & Audio First (TTS)', icon: 'eye' },
  { id: 'visual', label: 'Visual Matrix', icon: 'matrix' },
] as const

function ViewPicker() {
  const [view, setView] = useState<(typeof VIEWS)[number]>(VIEWS[0])
  const picker = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  const labelId = useId()
  const selectedId = useId()

  function select(option: (typeof VIEWS)[number]) {
    setView(option)
    if (picker.current) picker.current.open = false
    summary.current?.focus()
  }

  return (
    <div className="reader-view">
      <span className="reader-view__label" id={labelId}>Τρόπος προβολής</span>
      <details ref={picker} className="reader-view__picker">
        <summary ref={summary} aria-labelledby={`${labelId} ${selectedId}`}>
          <span id={selectedId}>{view.label}</span>
          <span className="reader-view__sign" aria-hidden="true" />
        </summary>
        <fieldset aria-labelledby={labelId}>
          {VIEWS.map((option) => (
            <label key={option.id} className="reader-view__option">
              <input
                type="radio"
                name={labelId}
                value={option.id}
                checked={view.id === option.id}
                onChange={() => select(option)}
              />
              <LeafletReaderIcon name={option.icon} compact />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      </details>
    </div>
  )
}

function SourcePanel({ text }: { text: string }) {
  return (
    <details className="reader-source">
      <summary>Δείτε το αρχικό κείμενο ΦΟΧ</summary>
      <div className="reader-source__text">{text}</div>
    </details>
  )
}

function ReaderAccordion({ level, title, icon, children }: {
  level: 'chapter' | 'unit'
  title: string
  icon: ReaderIconName
  children: ReactNode
}) {
  const Heading = level === 'chapter' ? 'h2' : 'h3'
  return (
    <details className={`reader-toggle reader-toggle--${level}`}>
      <summary>
        <Heading>
          <LeafletReaderIcon name={icon} />
          <span>{title}</span>
        </Heading>
      </summary>
      <div className={`reader-${level}__body`}>{children}</div>
    </details>
  )
}

function IllustratedRow({ row, as: Tag }: { row: ReaderRow; as: 'p' | 'li' }) {
  return (
    <Tag className="reader-row">
      <span className="reader-row__icon" aria-hidden="true"><LeafletReaderIcon name={row.icon} /></span>
      <span className="reader-row__text">
        {'lines' in row ? row.lines.map((line, index) => (
          <span key={index} className="reader-row__line">{line}</span>
        )) : row.text}
      </span>
    </Tag>
  )
}

function LeafletBlock({ block }: { block: ReaderBlock }) {
  if (block.type === 'action') {
    return <p className={`reader-action${block.urgent ? ' reader-action--urgent' : ''}`}>{block.text}</p>
  }
  if (block.type === 'frequency') {
    return (
      <div className="reader-frequency">
        <h4>{block.title}</h4>
        <ul>{block.rows.map((row, index) => <IllustratedRow key={index} row={row} as="li" />)}</ul>
      </div>
    )
  }
  return <div>{block.rows.map((row, index) => <IllustratedRow key={index} row={row} as="p" />)}</div>
}

function LeafletUnit({ unit }: { unit: ReaderUnit }) {
  return (
    <article id={unit.id} className="reader-unit">
      <ReaderAccordion level="unit" title={unit.title} icon={unit.icon}>
        <small className="reader-unit__label">{unit.label}</small>
        {unit.blocks.map((block, index) => <LeafletBlock key={index} block={block} />)}
        <SourcePanel text={unit.source} />
      </ReaderAccordion>
    </article>
  )
}

function LeafletChapter({ chapter }: { chapter: ReaderChapter }) {
  return (
    <section id={chapter.id} className="reader-chapter">
      <ReaderAccordion level="chapter" title={chapter.title} icon={chapter.icon}>
        {chapter.units.map((unit) => <LeafletUnit key={unit.id} unit={unit} />)}
      </ReaderAccordion>
    </section>
  )
}

type LoadedDemo = NonNullable<Awaited<ReturnType<typeof loadLeafletDemo>>>

export function LeafletDemoScreen({ barcode }: { barcode: string }) {
  const [result, setResult] = useState<LoadedDemo | 'missing' | 'error' | null>(null)
  const back = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    back.current?.focus({ preventScroll: true })
    let cancelled = false
    async function load() {
      try {
        const data = await loadLeafletDemo(barcode)
        if (!cancelled) setResult(data ?? 'missing')
      } catch {
        if (!cancelled) setResult('error')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [barcode])

  const loaded = result && typeof result === 'object' ? result : null

  return (
    <div className="leaflet-reader" data-icf-mode="easy-read">
      <header className="leaflet-reader__header">
        <div className="leaflet-reader__brand">
          <b>ClearMed</b>
          <button ref={back} type="button" onClick={navigateBack} aria-label="Πίσω">
            <Icon name="back" size={22} />
          </button>
        </div>
        {loaded && <ViewPicker />}
      </header>
      <main className="leaflet-reader__layout">
        {!result && <p role="status">Φόρτωση φύλλου οδηγιών…</p>}
        {result === 'missing' && <p role="alert">Δεν υπάρχει δοκιμαστικό φύλλο οδηγιών για αυτόν τον κωδικό.</p>}
        {result === 'error' && <p role="alert">Το δοκιμαστικό φύλλο οδηγιών δεν φορτώθηκε. Δοκιμάστε ξανά.</p>}
        {loaded && (
          <>
            <div className="leaflet-reader__hero">
              <small>ΠΡΟΣΒΑΣΙΜΟΣ ΟΔΗΓΟΣ</small>
              <h1>{loaded.demo.brand} {strengthLabel(loaded.demo.package.strength)}</h1>
              <p>{loaded.demo.substance} · {loaded.demo.formLabel}</p>
              <p className="leaflet-reader__notice">
                Πρωτότυπο επίδειξης, όχι συνταγή. Δεν έχει καταχωριστεί προσωπική δόση.
                {' '}Το ΦΟΧ και οι απλές αποδόσεις δεν έχουν επικυρωθεί ανεξάρτητα.
              </p>
              <p className="leaflet-reader__status" role="status">Επίσημο κείμενο πηγής σε ευανάγνωστες γραμμές.</p>
            </div>
            {loaded.demo.chapters.map((chapter) => <LeafletChapter key={chapter.id} chapter={chapter} />)}
            <SourcePanel text={loaded.source} />
            <footer>Το ClearMed υποστηρίζει την κατανόηση και δεν αντικαθιστά τον γιατρό ή τον φαρμακοποιό.</footer>
          </>
        )}
      </main>
    </div>
  )
}
