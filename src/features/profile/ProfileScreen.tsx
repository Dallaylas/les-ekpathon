import { useEffect, useId, useRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { navigateBack } from '../../routing/useRoute'
import type { Profile } from '../../types'
import type { ReaderViewId } from '../guidance/readerView'
import { ProfilePage } from './ProfilePage'

/** The two reading modes offered as switches (moved here from Home); off means the profile decides. */
const READING_SWITCHES: readonly { view: ReaderViewId; label: string; hint: string }[] = [
  { view: 'easy-read', label: 'Εύκολη ανάγνωση', hint: 'Πιο απλές λέξεις και μικρότερες προτάσεις στις οδηγίες.' },
  { view: 'enhanced-visibility', label: 'Υψηλή αντίθεση', hint: 'Μεγαλύτερα γράμματα και πιο έντονα χρώματα στις οδηγίες.' },
]

/** Profile and settings, pushed from the top-right button on Home. */
export function ProfileScreen({
  profile,
  viewOverride,
  onViewChange,
}: {
  profile: Profile
  viewOverride: ReaderViewId | null
  onViewChange: (view: ReaderViewId | null) => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])
  const switchId = useId()

  return (
    <MobileShell
      header={<TopBar title="Προφίλ και ρυθμίσεις" onBack={navigateBack} headingRef={headingRef} />}
    >
      <section className="screen reading-switches" aria-labelledby={`${switchId}-title`}>
        <h2 id={`${switchId}-title`}>Τρόπος προβολής</h2>
        {READING_SWITCHES.map((item) => (
          <label key={item.view} className="setting setting--toggle" htmlFor={`${switchId}-${item.view}`}>
            <span>
              <span className="setting__label">{item.label}</span>
              <span className="field-hint">{item.hint}</span>
            </span>
            <input
              id={`${switchId}-${item.view}`}
              type="checkbox"
              role="switch"
              className="setting__switch"
              checked={viewOverride === item.view}
              onChange={(e) => onViewChange(e.target.checked ? item.view : null)}
            />
          </label>
        ))}
      </section>
      <ProfilePage profile={profile} />
    </MobileShell>
  )
}
