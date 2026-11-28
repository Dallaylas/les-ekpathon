import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import './easyInteraction.css'

export interface EasyInteractionPage {
  id: string
  title?: string
  content: ReactNode
}

export interface EasyInteractionSection {
  title: string
  pages: readonly EasyInteractionPage[]
}

interface EasyInteractionProps {
  sections: readonly EasyInteractionSection[]
  fixedHeader?: ReactNode
  introduction: ReactNode
}

interface Pagination {
  pages: readonly EasyInteractionPage[]
  columns: number[]
}

const EMPTY_PAGES: readonly EasyInteractionPage[] = []
const SECTION_ICONS = ['pill', 'warning', 'clock', 'heart', 'package', 'document'] as const

function wrap(index: number, count: number) {
  return (index + count) % count
}

function SegmentedProgress({ count, current }: { count: number; current: number }) {
  const segments = Math.min(count, 24)
  const active = Math.floor(current * segments / count)

  return (
    <div className="ei-progress" aria-hidden="true">
      {Array.from({ length: segments }, (_, index) => (
        <span key={index} data-current={index === active} />
      ))}
    </div>
  )
}

export function EasyInteractionView({ sections, fixedHeader, introduction }: EasyInteractionProps) {
  const [sectionIndex, setSectionIndex] = useState(0)
  const [pageIndex, setPageIndex] = useState(0)
  const [reading, setReading] = useState(Boolean(sections[0]?.pages.length))
  const [pagination, setPagination] = useState<Pagination | null>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusHeading = useRef(false)
  const section = sections[sectionIndex]
  const pages = section?.pages ?? EMPTY_PAGES
  const measured = pagination?.pages === pages
  const columns = measured ? pagination.columns : pages.map(() => 1)
  const pageCount = columns.reduce((total, count) => total + count, 0)
  const current = Math.min(pageIndex, Math.max(0, pageCount - 1))

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    // CSS lays out the original content in viewport-sized columns. A column is
    // a page, so even long paragraphs remain available in full.
    function measure() {
      if (!viewport) return
      const tracks = Array.from(viewport.querySelectorAll<HTMLElement>('.ei-track'))
      const columns = tracks.map((track) => {
        const width = track.getBoundingClientRect().width
        return width ? Math.max(1, Math.ceil((track.scrollWidth - 1) / width)) : 1
      })
      setPagination((previous) => previous?.pages === pages &&
        previous.columns.length === columns.length &&
        previous.columns.every((count, index) => count === columns[index])
        ? previous : { pages, columns })
    }

    const resize = new ResizeObserver(measure)
    const mutation = new MutationObserver(measure)
    resize.observe(viewport)
    mutation.observe(viewport, { subtree: true, childList: true, characterData: true })
    document.fonts?.addEventListener('loadingdone', measure)
    measure()
    return () => {
      resize.disconnect()
      mutation.disconnect()
      document.fonts?.removeEventListener('loadingdone', measure)
    }
  }, [pages])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (focusHeading.current) {
      headingRef.current?.focus({ preventScroll: true })
      focusHeading.current = false
    }
    // Keep controls on later columns out of the keyboard order.
    const track = viewport?.querySelector<HTMLElement>('.ei-track[data-active="true"]')
    if (!viewport || !track) return
    const bounds = viewport.getBoundingClientRect()
    for (const control of track.querySelectorAll<HTMLElement>('button, a, input, summary')) {
      const rect = control.getBoundingClientRect()
      control.inert = rect.right <= bounds.left || rect.left >= bounds.right
    }
  }, [current, reading, pagination])

  function navigate(direction: -1 | 1) {
    if (reading) {
      if (pageCount > 0) setPageIndex(wrap(current + direction, pageCount))
    } else {
      setSectionIndex((index) => wrap(index + direction, sections.length))
    }
  }

  function show(readPages: boolean) {
    focusHeading.current = true
    setPageIndex(0)
    setReading(readPages)
  }

  let trackIndex = 0
  let columnIndex = current
  while (trackIndex < columns.length - 1 && columnIndex >= columns[trackIndex]) {
    columnIndex -= columns[trackIndex]
    trackIndex++
  }
  return (
    <MobileShell
      header={fixedHeader}
      scroll={false}
      footer={section && (
        <nav className="ei-controls" aria-label={reading ? 'Πλοήγηση σελίδων' : 'Πλοήγηση ενοτήτων'}>
          <div className="ei-navigation">
            <Button onClick={() => navigate(-1)} aria-label={reading ? 'Προηγούμενη σελίδα' : 'Προηγούμενη ενότητα'}>
              <Icon name="arrowLeft" size={20} />
              Πίσω
            </Button>
            <Button onClick={() => navigate(1)} aria-label={reading ? 'Επόμενη σελίδα' : 'Επόμενη ενότητα'}>
              <Icon name="arrowRight" size={20} />
              Επόμενο
            </Button>
          </div>
          <div className="ei-action-slot" data-reading={reading}>
            <Button variant="primary" className="ei-open" disabled={!pageCount} onClick={() => show(true)}>
              Διάβασε την ενότητα
            </Button>
            <Button className="ei-return" onClick={() => show(false)}>
              <Icon name="undo" size={20} />
              Επιστροφή στις ενότητες
            </Button>
          </div>
        </nav>
      )}
    >
      <div className="ei-layout leaflet-reader" data-icf-mode="easy-interaction">
        {introduction}
        {section ? (
          <section className="ei-card" data-reading={reading} aria-label="Περιεχόμενο οδηγού">
            <div className="ei-card-body">
              <header className="ei-section-heading">
                <div className="ei-section-title">
                  {!reading && <Icon name={SECTION_ICONS[sectionIndex] ?? 'document'} size={48} />}
                  <h2 ref={headingRef} tabIndex={-1}>{section.title}</h2>
                </div>
              </header>
              {!reading && <span className="ei-heading-space" aria-hidden="true">{section.title}</span>}
              <div className="ei-viewport" ref={viewportRef}>
                {pages.map((page, index) => {
                  const active = reading && index === trackIndex
                  return (
                    <article
                      key={page.id}
                      className="ei-track"
                      data-active={active}
                      inert={!active}
                      style={active ? { transform: `translateX(-${columnIndex * 100}%)` } : undefined}
                    >
                      {page.title && (
                        <header className="ei-page-heading">
                          <h3>{page.title}</h3>
                        </header>
                      )}
                      {page.content}
                    </article>
                  )
                })}
              </div>
            </div>
            <footer className="ei-card-footer">
              <div className="ei-page-status">
                {pageCount > 0 && <SegmentedProgress count={pageCount} current={current} />}
                <p className="ei-status" role="status">
                  {reading ? `Σελίδα ${current + 1} από ${pageCount}` : pageCount === 1 ? '1 σελίδα' : `${pageCount} σελίδες`}
                </p>
              </div>
              <div className="ei-section-status">
                <p className="ei-status" role="status">Ενότητα {sectionIndex + 1} από {sections.length}</p>
                <SegmentedProgress count={sections.length} current={sectionIndex} />
              </div>
            </footer>
          </section>
        ) : <p role="status">Δεν υπάρχουν διαθέσιμες οδηγίες.</p>}
      </div>
    </MobileShell>
  )
}
