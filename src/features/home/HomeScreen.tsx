import { MobileShell } from '../../components/layout/MobileShell'
import { WaveHeader } from '../../components/layout/WaveHeader'
import { navigate } from '../../routing/useRoute'
import { MyMedicinesPage } from '../myMedicines/MyMedicinesPage'
import './home.css'

function LineIcon({ d, size = 26, stroke = 2 }: { d: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

const PILL = 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM7 10l7 7'
const MIC = 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3'
const PLUS = 'M12 5v14M5 12h14'
const USER = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'

/**
 * Home, "Τα φάρμακά μου": the medicines list (or the empty state), Profile
 * at the top right, and the bottom bar: My medicines · Βοηθός · Προσθήκη.
 * The reading-mode switches live in Profile.
 */
export function HomeScreen() {
  return (
    <MobileShell
      header={
        <WaveHeader
          title="ClearMed ICF"
          brandLogo={`${import.meta.env.BASE_URL}favicon.svg`}
          actions={
            <button type="button" className="home-profile" aria-label="Προφίλ και ρυθμίσεις" onClick={() => navigate('profile')}>
              <span className="home-profile__content">
                <LineIcon d={USER} size={28} stroke={2.2} />
                <span>Προφίλ</span>
              </span>
            </button>
          }
        />
      }
      footer={
        <nav className="tab-bar" aria-label="Κύρια πλοήγηση">
          <button type="button" className="tab-bar__tab" aria-current="page" aria-label="Τα φάρμακά μου">
            <span className="tab-bar__pill">
              <LineIcon d={PILL} />
            </span>
            <span className="tab-bar__label--full">Τα φάρμακά μου</span>
            <span className="tab-bar__label--short" aria-hidden="true">
              {'Φάρ­μα­κα'}
            </span>
          </button>
          <button type="button" className="tab-bar__main" aria-label="Βοηθός" onClick={() => navigate('agent')}>
            <span className="tab-bar__main-circle" aria-hidden="true">
              <LineIcon d={MIC} size={32} />
            </span>
            <span className="tab-bar__main-label" aria-hidden="true">
              {'Βοη­θός'}
            </span>
          </button>
          <button type="button" className="tab-bar__tab" aria-label="Προσθήκη φαρμάκου" onClick={() => navigate('add')}>
            <span className="tab-bar__pill">
              <LineIcon d={PLUS} />
            </span>
            <span>{'Προσ­θή­κη'}</span>
          </button>
        </nav>
      }
    >
      <h1 className="home-medicines-title">Τα φάρμακά μου</h1>
      <MyMedicinesPage />
    </MobileShell>
  )
}
