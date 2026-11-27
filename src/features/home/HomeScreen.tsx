import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Icon, type IconName } from '../../components/ui/Icon'
import { navigate } from '../../routing/useRoute'
import type { HomePageId, Profile } from '../../types'
import type { Selection } from '../medicines/types'
import { ScanPage } from '../scan/ScanPage'
import { MainPage } from './MainPage'
import './home.css'

const PAGES: readonly { id: HomePageId; label: string; icon: IconName }[] = [
  { id: 'scan', label: 'Σάρωση', icon: 'camera' },
  { id: 'home', label: 'Αρχική', icon: 'home' },
]

interface HomeScreenProps {
  profile: Profile
  page: HomePageId
}

/**
 * Two pages side by side: scan on the left, main on the right. Swipe between
 * them (native scroll-snap) or use the tab bar. The URL hash follows the
 * page on screen, with replaceState so swipes do not fill the history.
 */
export function HomeScreen({ profile, page }: HomeScreenProps) {
  const pagerRef = useRef<HTMLDivElement>(null)
  const index = PAGES.findIndex((p) => p.id === page)
  const indexRef = useRef(index)
  const firstRun = useRef(true)

  // The medicine being worked on, shared by both pages: the scanner sets it,
  // the main page shows it.
  const [selection, setSelection] = useState<Selection | null>(null)

  const goTo = (id: HomePageId) => navigate(id, { replace: true })

  function onBarcodeFound(found: Selection) {
    setSelection(found)
    goTo('home')
  }

  // Route changed (tab tap, back button, deep link): scroll the pager to it.
  useLayoutEffect(() => {
    indexRef.current = index
    const pager = pagerRef.current
    if (!pager) return
    const left = index * pager.clientWidth
    const instant =
      firstRun.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    firstRun.current = false
    if (Math.abs(pager.scrollLeft - left) > 1) {
      pager.scrollTo({ left, behavior: instant ? 'instant' : 'smooth' })
    }
  }, [index])

  // Keep the current page in place when the screen rotates or resizes.
  useEffect(() => {
    const pager = pagerRef.current
    if (!pager) return
    const observer = new ResizeObserver(() => {
      pager.scrollTo({ left: indexRef.current * pager.clientWidth, behavior: 'instant' })
    })
    observer.observe(pager)
    return () => observer.disconnect()
  }, [])

  // Swipe ended: make the page that snapped into view the current route.
  const settleTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(settleTimer.current), [])
  function onScroll() {
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      const pager = pagerRef.current
      if (!pager || !pager.clientWidth) return
      const settled = Math.round(pager.scrollLeft / pager.clientWidth)
      if (settled !== indexRef.current && PAGES[settled]) goTo(PAGES[settled].id)
    }, 120)
  }

  // Tab pattern: arrow keys move between the two tabs.
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  function onTabKeyDown(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + PAGES.length) % PAGES.length
    goTo(PAGES[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <MobileShell
      scroll={false}
      header={
        <TopBar
          actions={
            <button
              type="button"
              className="icon-button"
              aria-label="Ρυθμίσεις"
              onClick={() => navigate('settings')}
            >
              <Icon name="settings" size={28} />
            </button>
          }
        />
      }
      footer={
        <nav className="tab-bar" aria-label="Σελίδες">
          <div role="tablist" className="tab-bar__list" onKeyDown={onTabKeyDown}>
            {PAGES.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => {
                  tabRefs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tab-${p.id}`}
                aria-controls={`page-${p.id}`}
                aria-selected={p.id === page}
                tabIndex={p.id === page ? 0 : -1}
                className="tab-bar__tab"
                onClick={() => goTo(p.id)}
              >
                <Icon name={p.icon} size={26} />
                {p.label}
              </button>
            ))}
          </div>
        </nav>
      }
    >
      <div className="pager" ref={pagerRef} onScroll={onScroll}>
        {PAGES.map((p) => (
          <section
            key={p.id}
            id={`page-${p.id}`}
            role="tabpanel"
            aria-labelledby={`tab-${p.id}`}
            className={`pager__page pager__page--${p.id}`}
            inert={p.id !== page}
          >
            {p.id === 'scan' ? (
              <ScanPage active={page === 'scan'} onFound={onBarcodeFound} />
            ) : (
              <MainPage
                // A different medicine starts a fresh dosage and card.
                key={selection?.medicine.id ?? 'none'}
                profile={profile}
                selection={selection}
                onSelect={setSelection}
                onOpenScan={() => goTo('scan')}
              />
            )}
          </section>
        ))}
      </div>
    </MobileShell>
  )
}
