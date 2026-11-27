import { useEffect, useRef, useState } from 'react'
import { Panel } from '../../components/ui/Panel'
import { Icon } from '../../components/ui/Icon'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { MedicationSearch } from '../medication/MedicationSearch'
import { SampleMedicationList } from '../medication/SampleMedicationList'
import { RegimenForm } from '../medication/RegimenForm'
import { CardToolbar } from '../guidance/CardToolbar'
import { GuidanceCard } from '../guidance/GuidanceCard'
import { ProfileSummary } from '../profile/ProfileSummary'
import type { Profile } from '../../types'
import '../medication/medication.css'
import '../guidance/guidance.css'

interface MainPageProps {
  profile: Profile
  onOpenScan: () => void
}

/**
 * Right page of home: medication, dosage and the guidance card on one page.
 * The saved profile is already applied; it shows at the top.
 */
export function MainPage({ profile, onOpenScan }: MainPageProps) {
  const [cardShown, setCardShown] = useState(false)
  const [cardVersion, setCardVersion] = useState(0)
  const cardHeadingRef = useRef<HTMLHeadingElement>(null)

  // After "create card": bring the card into view and move focus to it.
  useEffect(() => {
    if (cardVersion === 0) return
    const heading = cardHeadingRef.current
    if (!heading) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    heading.focus({ preventScroll: true })
  }, [cardVersion])

  function showCard() {
    setCardShown(true)
    setCardVersion((n) => n + 1)
  }

  return (
    <div className="screen">
      <ProfileSummary profile={profile} />

      <Panel title="Φάρμακο">
        <MedicationSearch />
        <SampleMedicationList />
        <button type="button" className="scan-link" onClick={onOpenScan}>
          <Icon name="camera" size={28} />
          <span>
            <span className="scan-link__label">Σάρωση φύλλου οδηγιών</span>
            <span className="scan-link__hint">ή σύρετε προς τα δεξιά</span>
          </span>
        </button>
      </Panel>

      <Panel title="Δοσολογία" description="Όπως την όρισε ο γιατρός σας.">
        <RegimenForm onCreate={showCard} />
      </Panel>

      {cardShown && (
        <section className="card-section" aria-labelledby="card-section-title">
          <h2 id="card-section-title" ref={cardHeadingRef} tabIndex={-1} className="card-section__title">
            Η κάρτα οδηγιών σας
          </h2>
          <CardToolbar />
          <GuidanceCard />
        </section>
      )}

      <Disclaimer />
    </div>
  )
}
