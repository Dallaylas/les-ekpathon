import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { Icon } from '../../components/ui/Icon'
import { navigateBack } from '../../routing/useRoute'
import { RegimenSummary } from '../medication/RegimenSummary'
import type { Regimen } from '../medication/regimen'
import { strengthLabel } from '../medicines/format'
import { LeafletReaderIcon, type ReaderIconName } from './LeafletReaderIcon'
import { loadLeafletDemo, type ReaderBlock, type ReaderChapter, type ReaderRow, type ReaderUnit } from './leafletDemo'
import type { ReaderViewId } from './readerView'
import { ReaderFold, ViewPicker } from './ViewPicker'
import './guidance.css'
import './leafletReader.css'

function SourcePanel({ text, heading }: { text: string; heading?: string }) {
  const remainder = heading && text.startsWith(heading) ? text.slice(heading.length) : ''
  const excerpt = /^\s+\p{Lu}/u.test(remainder) ? remainder.trimStart() : text

  return (
    <details className="reader-source">
      <summary>Δείτε το αρχικό φύλλο οδηγιών</summary>
      <ReaderFold>
        <div className="reader-source__text">{excerpt}</div>
      </ReaderFold>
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
      <ReaderFold>
        <div className={`reader-${level}__body`}>{children}</div>
      </ReaderFold>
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
  if (block.type === 'intro') {
    return <p className="reader-intro"><strong>{block.text}</strong></p>
  }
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
        {unit.blocks.map((block, index) => <LeafletBlock key={index} block={block} />)}
        <SourcePanel text={unit.source} heading={unit.title} />
      </ReaderAccordion>
    </article>
  )
}

function LeafletChapter({ chapter, children }: { chapter: ReaderChapter; children?: ReactNode }) {
  return (
    <section id={chapter.id} className="reader-chapter">
      <ReaderAccordion level="chapter" title={chapter.title} icon={chapter.icon}>
        {children}
        {chapter.units.map((unit) => <LeafletUnit key={unit.id} unit={unit} />)}
      </ReaderAccordion>
    </section>
  )
}

type LoadedDemo = NonNullable<Awaited<ReturnType<typeof loadLeafletDemo>>>

export function LeafletDemoScreen({ barcode, regimen, defaultView, children }: {
  barcode: string
  regimen: Regimen
  defaultView: ReaderViewId
  children?: ReactNode
}) {
  const [result, setResult] = useState<LoadedDemo | 'missing' | 'error' | null>(null)
  const [selectedView, setSelectedView] = useState<ReaderViewId | null>(null)
  const view = selectedView ?? defaultView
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
    <MobileShell>
      <div className="leaflet-reader" data-icf-mode={view}>
        <header className="leaflet-reader__header">
          <div className="leaflet-reader__brand">
            <b>ClearMed</b>
            <button ref={back} type="button" onClick={navigateBack} aria-label="Πίσω">
              <Icon name="back" size={22} />
            </button>
          </div>
          {loaded && <ViewPicker view={view} onSelect={setSelectedView} />}
        </header>
        <div className="leaflet-reader__layout">
          {!result && <p role="status">Φόρτωση φύλλου οδηγιών…</p>}
          {result === 'missing' && <p role="alert">Δεν υπάρχει δοκιμαστικό φύλλο οδηγιών για αυτόν τον κωδικό.</p>}
          {result === 'error' && <p role="alert">Το δοκιμαστικό φύλλο οδηγιών δεν φορτώθηκε. Δοκιμάστε ξανά.</p>}
          {loaded && (
            <>
              <div className="leaflet-reader__hero">
                <small>ΠΡΟΣΒΑΣΙΜΟΣ ΟΔΗΓΟΣ</small>
                <h1>{loaded.details.brand} {strengthLabel(loaded.details.strength)}</h1>
                <p>{loaded.details.substance} · {loaded.details.formLabel}</p>
                <p className="leaflet-reader__notice">
                  Δοκιμαστικός οδηγός. Οι πληροφορίες του δεν έχουν ελεγχθεί ανεξάρτητα.
                </p>
              </div>
              {loaded.chapters.map((chapter) => (
                <LeafletChapter key={chapter.id} chapter={chapter}>
                  {chapter.id === 'ch3' && (
                    <section className="reader-regimen" aria-labelledby="reader-regimen-title">
                      <h3 id="reader-regimen-title">Το πρόγραμμα λήψης σας</h3>
                      <RegimenSummary regimen={regimen} />
                    </section>
                  )}
                </LeafletChapter>
              ))}
              <SourcePanel text={loaded.source} />
            </>
          )}
          {children}
        </div>
      </div>
    </MobileShell>
  )
}
