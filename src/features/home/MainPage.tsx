import { useEffect, useRef, useState } from 'react'
import { Panel } from '../../components/ui/Panel'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { MedicationPicker } from '../medication/MedicationPicker'
import { RegimenForm } from '../medication/RegimenForm'
import { EMPTY_REGIMEN, type Regimen } from '../medication/regimen'
import { CardToolbar } from '../guidance/CardToolbar'
import { GuidanceCard } from '../guidance/GuidanceCard'
import type { CardMode } from '../guidance/cardContent'
import { ProfileSummary } from '../profile/ProfileSummary'
import { useLeaflet } from '../medicines/leaflet'
import { useMedicines } from '../medicines/medicineStore'
import type { Selection } from '../medicines/types'
import type { Profile } from '../../types'
import '../medication/medication.css'
import '../guidance/guidance.css'

interface MainPageProps {
  profile: Profile
  selection: Selection | null
  onSelect: (selection: Selection | null) => void
  onOpenScan: () => void
}

/** Profile needs that call for the shorter card by default. */
function prefersSimple(profile: Profile): boolean {
  const { comprehension, attention, memory } = profile.needs
  return Boolean(comprehension || attention || memory)
}

/**
 * Right page of home: the medicine (found by barcode or search), the dosage,
 * and the guidance card, on one page. The saved profile is already applied.
 */
export function MainPage({ profile, selection, onSelect, onOpenScan }: MainPageProps) {
  const medicines = useMedicines()
  const [regimen, setRegimen] = useState<Regimen>(EMPTY_REGIMEN)
  const [mode, setMode] = useState<CardMode>(() => (prefersSimple(profile) ? 'simple' : 'detailed'))
  const [cardShown, setCardShown] = useState(false)
  const [error, setError] = useState('')
  const [cardVersion, setCardVersion] = useState(0)
  const cardHeadingRef = useRef<HTMLHeadingElement>(null)

  // Start loading the leaflet as soon as a medicine is chosen.
  const leaflet = useLeaflet(selection?.medicine.leaflet ?? null)

  // After "create card": bring the card into view and move focus to it.
  useEffect(() => {
    if (cardVersion === 0) return
    const heading = cardHeadingRef.current
    if (!heading) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    heading.focus({ preventScroll: true })
  }, [cardVersion])

  function createCard() {
    if (!selection) {
      setError('Επιλέξτε πρώτα φάρμακο: σαρώστε το barcode ή αναζητήστε το.')
      return
    }
    setError('')
    setCardShown(true)
    setCardVersion((n) => n + 1)
  }

  return (
    <div className="screen">
      <ProfileSummary profile={profile} />

      <Panel title="Φάρμακο">
        <MedicationPicker
          selection={selection}
          onSelect={(next) => {
            onSelect(next)
            if (next) setError('')
          }}
          onOpenScan={onOpenScan}
        />
      </Panel>

      <Panel title="Δοσολογία" description="Όπως την όρισε ο γιατρός σας.">
        <RegimenForm
          value={regimen}
          onChange={setRegimen}
          onCreate={createCard}
          error={error}
        />
      </Panel>

      {cardShown && selection && (
        <section className="card-section" aria-labelledby="card-section-title">
          <h2
            id="card-section-title"
            ref={cardHeadingRef}
            tabIndex={-1}
            className="card-section__title"
          >
            Η κάρτα οδηγιών σας
          </h2>
          <CardToolbar mode={mode} onModeChange={setMode} />
          <GuidanceCard
            selection={selection}
            regimen={regimen}
            mode={mode}
            leaflet={leaflet}
            sourceUrl={
              medicines.status === 'ready'
                ? medicines.db.source_url
                : 'https://github.com/lighteternal/drugbase-gr'
            }
          />
        </section>
      )}

      <Disclaimer />
    </div>
  )
}
