import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { WaveHeader } from '../../components/layout/WaveHeader'
import '../../components/ui/rowButton.css'
import { navigateBack } from '../../routing/useRoute'
import { RegimenSummary } from '../medication/RegimenSummary'
import type { Regimen } from '../medication/regimen'
import { strengthLabel } from '../medicines/format'
import { EasyInteractionView, type EasyInteractionPage } from './EasyInteractionView'
import { LeafletReaderIcon, type ReaderIconName } from './LeafletReaderIcon'
import { loadLeafletDemo, type ReaderBlock, type ReaderChapter, type ReaderRow, type ReaderUnit } from './leafletDemo'
import type { ReaderViewId } from './readerView'
import { ReaderFold } from './ViewPicker'
import './guidance.css'
import './leafletReader.css'

function SourcePanel({ text, heading, greenCards }: { text: string; heading?: string; greenCards: boolean }) {
  const remainder = heading && text.startsWith(heading) ? text.slice(heading.length) : ''
  const excerpt = /^\s+\p{Lu}/u.test(remainder) ? remainder.trimStart() : text

  return (
    <details className="reader-source">
      <summary className={greenCards ? 'row-button row-button--primary' : undefined}>
        <span className={greenCards ? 'row-button__content' : undefined}>
          <span className={greenCards ? 'row-button__text' : undefined}>Δείτε το αρχικό φύλλο οδηγιών</span>
          {greenCards && <span className="reader-toggle__indicator" aria-hidden="true" />}
        </span>
      </summary>
      <ReaderFold>
        <div className="reader-source__text">{excerpt}</div>
      </ReaderFold>
    </details>
  )
}

function ReaderAccordion({ level, title, icon, greenCards, children }: {
  level: 'chapter' | 'unit'
  title: string
  icon: ReaderIconName
  greenCards: boolean
  children: ReactNode
}) {
  const Heading = level === 'chapter' ? 'h2' : 'h3'
  const pictogram = <LeafletReaderIcon name={icon} />
  return (
    <details className={`reader-toggle reader-toggle--${level}`}>
      <summary className={greenCards ? 'row-button row-button--primary' : undefined}>
        <Heading className={greenCards ? 'row-button__content' : undefined}>
          {greenCards ? <span className="row-button__icon">{pictogram}</span> : pictogram}
          <span className={greenCards ? 'row-button__text' : undefined}>{title}</span>
          {greenCards && <span className="reader-toggle__indicator" aria-hidden="true" />}
        </Heading>
      </summary>
      <ReaderFold>
        <div className={`reader-${level}__body`}>{children}</div>
      </ReaderFold>
    </details>
  )
}

function LeafletRow({ row, as: Tag, illustrated }: { row: ReaderRow; as: 'p' | 'li'; illustrated: boolean }) {
  return (
    <Tag className="reader-row">
      {illustrated && <span className="reader-row__icon" aria-hidden="true"><LeafletReaderIcon name={row.icon} /></span>}
      <span className="reader-row__text">
        {'lines' in row ? row.lines.map((line, index) => (
          <span key={index} className="reader-row__line">{line}</span>
        )) : row.text}
      </span>
    </Tag>
  )
}

function LeafletBlock({ block, illustrated }: { block: ReaderBlock; illustrated: boolean }) {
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
        <ul>{block.rows.map((row, index) => <LeafletRow key={index} row={row} as="li" illustrated={illustrated} />)}</ul>
      </div>
    )
  }
  return <div>{block.rows.map((row, index) => <LeafletRow key={index} row={row} as="p" illustrated={illustrated} />)}</div>
}

function LeafletUnit({ unit, greenCards }: { unit: ReaderUnit; greenCards: boolean }) {
  return (
    <article id={unit.id} className="reader-unit">
      <ReaderAccordion level="unit" title={unit.question ?? unit.title} icon={unit.icon} greenCards={greenCards}>
        <LeafletUnitContent unit={unit} greenCards={greenCards} />
      </ReaderAccordion>
    </article>
  )
}

function LeafletUnitContent({ unit, illustrated = true, includeSource = true, greenCards = false }: {
  unit: ReaderUnit
  illustrated?: boolean
  includeSource?: boolean
  greenCards?: boolean
}) {
  return (
    <>
      {unit.blocks.map((block, index) => <LeafletBlock key={index} block={block} illustrated={illustrated} />)}
      {includeSource && <SourcePanel text={unit.source} heading={unit.title} greenCards={greenCards} />}
    </>
  )
}

function LeafletChapter({ chapter, greenCards, children }: { chapter: ReaderChapter; greenCards: boolean; children?: ReactNode }) {
  return (
    <section id={chapter.id} className="reader-chapter">
      <ReaderAccordion level="chapter" title={chapter.title} icon={chapter.icon} greenCards={greenCards}>
        {children}
        {chapter.units.map((unit) => <LeafletUnit key={unit.id} unit={unit} greenCards={greenCards} />)}
      </ReaderAccordion>
    </section>
  )
}

type LoadedDemo = NonNullable<Awaited<ReturnType<typeof loadLeafletDemo>>>

export function LeafletDemoScreen({ barcode, regimen, view, children }: {
  barcode: string
  regimen: Regimen
  view: ReaderViewId
  children?: ReactNode
}) {
  const [result, setResult] = useState<LoadedDemo | 'missing' | 'error' | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  const loaded = result && typeof result === 'object' ? result : null
  const greenCards = view === 'easy-read'
  const usesEasyInteraction = Boolean(loaded) && view === 'easy-interaction'

  useEffect(() => {
    back.current?.focus({ preventScroll: true })
  }, [barcode, usesEasyInteraction])

  useEffect(() => {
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

  const header = (
    <WaveHeader
      title="Medor"
      branded
      onBack={navigateBack}
      backRef={back}
    />
  )
  const medicineHeading = loaded && (
    <>
      <h1>{loaded.details.brand} {strengthLabel(loaded.details.strength)}</h1>
      <p>{loaded.details.substance} · {loaded.details.formLabel}</p>
    </>
  )
  const regimenTitle = 'Ποιο είναι το δικό μου πρόγραμμα λήψης;'

  if (loaded && view === 'easy-interaction') {
    const sections = loaded.chapters.map((chapter) => {
      const pages: EasyInteractionPage[] = chapter.units.map((unit) => ({
        id: unit.id,
        title: unit.question ?? unit.title,
        content: <LeafletUnitContent unit={unit} illustrated={false} includeSource={false} />,
      }))
      if (chapter.id === 'ch3') {
        pages.push({ id: 'regimen', title: regimenTitle, content: <RegimenSummary regimen={regimen} /> })
      }
      return { title: chapter.title, pages }
    })

    return (
      <EasyInteractionView
        key={barcode}
        sections={sections}
        fixedHeader={header}
        introduction={
          <div className="ei-medicine">
            <small>ΠΡΟΣΒΑΣΙΜΟΣ ΟΔΗΓΟΣ</small>
            {medicineHeading}
          </div>
        }
      />
    )
  }

  return (
    <MobileShell header={header}>
      <div className="leaflet-reader" data-icf-mode={view}>
        <div className="leaflet-reader__layout">
          {!result && <p role="status">Φόρτωση φύλλου οδηγιών…</p>}
          {result === 'missing' && <p role="alert">Δεν υπάρχει δοκιμαστικό φύλλο οδηγιών για αυτόν τον κωδικό.</p>}
          {result === 'error' && <p role="alert">Το δοκιμαστικό φύλλο οδηγιών δεν φορτώθηκε. Δοκιμάστε ξανά.</p>}
          {loaded && (
            <>
              <div className="leaflet-reader__hero">
                <small>ΠΡΟΣΒΑΣΙΜΟΣ ΟΔΗΓΟΣ</small>
                {medicineHeading}
              </div>
              {loaded.chapters.map((chapter) => (
                <LeafletChapter key={chapter.id} chapter={chapter} greenCards={greenCards}>
                  {chapter.id === 'ch3' && (
                    <section className="reader-regimen" aria-labelledby="reader-regimen-title">
                      <h3 id="reader-regimen-title">{regimenTitle}</h3>
                      <RegimenSummary regimen={regimen} />
                    </section>
                  )}
                </LeafletChapter>
              ))}
              <SourcePanel text={loaded.source} greenCards={greenCards} />
            </>
          )}
          {children}
        </div>
      </div>
    </MobileShell>
  )
}
