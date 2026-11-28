import { useEffect, useLayoutEffect, useRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Icon, type IconName } from '../../components/ui/Icon'
import { navigate } from '../../routing/useRoute'
import { reducedMotion } from '../../lib/motion'
import type { HomePageId, Profile } from '../../types'
import { MyMedicinesPage } from '../myMedicines/MyMedicinesPage'
import { ProfilePage } from '../profile/ProfilePage'
import './home.css'

const PAGES: readonly {
  id: HomePageId
  label: string
  /** Shown instead of label at the largest text size, where label won't fit. */
  shortLabel?: string
  title: string
  icon: IconName
}[] = [
  {
    id: 'medicines',
    label: 'Τα φάρμακά μου',
    shortLabel: 'Φάρμακα',
    title: 'Τα φάρμακά μου',
    icon: 'pill',
  },
  { id: 'profile', label: 'Προφίλ', title: 'Προφίλ και ρυθμίσεις', icon: 'user' },
]

interface HomeScreenProps {
  profile: Profile
  page: HomePageId
}

/**
 * The two tab pages side by side, My medicines and Profile: swipe between
 * them (native scroll-snap) or use the bottom bar, whose middle + button
 * opens Add medicine. The hash follows the page on screen, with
 * replaceState so swipes don't fill the history.
 */
export function HomeScreen({ profile, page }: HomeScreenProps) {
  const pagerRef = useRef<HTMLDivElement>(null)
  const index = PAGES.findIndex((p) => p.id === page)
  const indexRef = useRef(index)
  const firstRun = useRef(true)

  const goTo = (id: HomePageId) => navigate(id, { replace: true })

  // Route changed (tab tap, back button, deep link): scroll the pager to it.
  useLayoutEffect(() => {
    indexRef.current = index
    const pager = pagerRef.current
    if (!pager) return
    const left = index * pager.clientWidth
    const instant = firstRun.current || reducedMotion()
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

  const [medicinesTab, profileTab] = PAGES
  const tab = (p: (typeof PAGES)[number]) => (
    <button
      type="button"
      className="tab-bar__tab"
      aria-current={p.id === page ? 'page' : undefined}
      onClick={() => goTo(p.id)}
    >
      <Icon name={p.icon} size={26} />
      <span className={p.shortLabel ? 'tab-bar__label--full' : undefined}>{p.label}</span>
      {p.shortLabel && (
        <span className="tab-bar__label--short" aria-hidden="true">
          {p.shortLabel}
        </span>
      )}
    </button>
  )

  return (
    <MobileShell
      scroll={false}
      header={<TopBar title={PAGES[index].title} />}
      footer={
        <nav className="tab-bar" aria-label="Κύρια πλοήγηση">
          {tab(medicinesTab)}
          <button
            type="button"
            className="tab-bar__add"
            aria-label="Προσθήκη φαρμάκου"
            onClick={() => navigate('add')}
          >
            <span className="tab-bar__add-circle" aria-hidden="true">
              <Icon name="plus" size={34} />
            </span>
            <span className="tab-bar__add-label" aria-hidden="true">
              Προσθήκη
            </span>
          </button>
          {tab(profileTab)}
        </nav>
      }
    >
      <div className="pager" ref={pagerRef} onScroll={onScroll}>
        {PAGES.map((p) => (
          <section
            key={p.id}
            aria-label={p.title}
            className="pager__page"
            inert={p.id !== page}
          >
            {p.id === 'medicines' ? <MyMedicinesPage /> : <ProfilePage profile={profile} />}
          </section>
        ))}
      </div>
    </MobileShell>
  )
}
