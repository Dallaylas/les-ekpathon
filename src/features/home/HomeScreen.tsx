import { useRef } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Icon } from '../../components/ui/Icon'
import { navigate } from '../../routing/useRoute'
import { ViewPicker } from '../guidance/ViewPicker'
import type { ReaderViewId } from '../guidance/readerView'
import { MyMedicinesPage } from '../myMedicines/MyMedicinesPage'
import './home.css'

/**
 * Home: My medicines. The top-right button opens Profile and settings; the
 * bottom bar has My medicines (left), the raised voice assistant button
 * (middle) and Add medicine (right).
 */
export function HomeScreen({ view, isAutomatic, hasProfileNeeds, onViewChange }: {
  view: ReaderViewId
  isAutomatic: boolean
  hasProfileNeeds: boolean
  onViewChange: (view: ReaderViewId | null) => void
}) {
  const pickerArea = useRef<HTMLDivElement>(null)

  function resetView() {
    onViewChange(null)
    pickerArea.current?.querySelector('summary')?.focus()
  }

  return (
    <MobileShell
      header={
        <TopBar
          title="Τα φάρμακά μου"
          actions={
            <button
              type="button"
              className="icon-button"
              aria-label="Προφίλ και ρυθμίσεις"
              onClick={() => navigate('profile')}
            >
              <Icon name="user" size={28} />
            </button>
          }
        />
      }
      footer={
        <nav className="tab-bar" aria-label="Κύρια πλοήγηση">
          <button type="button" className="tab-bar__tab" aria-current="page">
            <Icon name="pill" size={26} />
            <span className="tab-bar__label--full">Τα φάρμακά μου</span>
            <span className="tab-bar__label--short" aria-hidden="true">
              Φάρμακα
            </span>
          </button>
          <button
            type="button"
            className="tab-bar__main"
            aria-label="Βοηθός AI"
            onClick={() => navigate('agent')}
          >
            <span className="tab-bar__main-circle" aria-hidden="true">
              <Icon name="mic" size={34} />
            </span>
            <span className="tab-bar__main-label" aria-hidden="true">
              Βοηθός
            </span>
          </button>
          <button type="button" className="tab-bar__tab" onClick={() => navigate('add')}>
            <Icon name="plus" size={26} />
            <span>Προσθήκη</span>
          </button>
        </nav>
      }
    >
      <div ref={pickerArea} className="home-reader-view">
        <ViewPicker view={view} onSelect={(next) => {
          if (next !== view) onViewChange(next)
        }} />
        {!isAutomatic && (
          <button type="button" className="text-button" onClick={resetView}>
            {hasProfileNeeds ? 'Χρήση της πρότασης του προφίλ' : 'Επαναφορά βασικής προβολής'}
          </button>
        )}
      </div>
      <MyMedicinesPage />
    </MobileShell>
  )
}
