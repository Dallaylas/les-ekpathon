import { useId, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { Panel } from '../../components/ui/Panel'
import { navigate } from '../../routing/useRoute'
import { SOURCE_URL } from '../medicines/medicineStore'
import { savedMedicinesStore } from '../myMedicines/savedMedicinesStore'
import { profileStore } from '../profile/profileStore'
import { settingsStore, updateSettings, useSettings, type AppSettings, type AssistantMode } from './settingsStore'
import './settings.css'

const CARD_MODE_OPTIONS = [
  { id: 'auto', label: 'Από το προφίλ' },
  { id: 'simple', label: 'Απλή' },
  { id: 'detailed', label: 'Αναλυτική' },
]

const ASSISTANT_MODE_OPTIONS: { id: AssistantMode; label: string }[] = [
  { id: 'off', label: 'Ανενεργή' },
  { id: 'low-vision', label: 'Για χαμηλή όραση' },
  { id: 'blind', label: 'Για τυφλούς' },
]

const ASSISTANT_MODE_HINTS: Record<AssistantMode, string> = {
  off: 'Ο φωνητικός βοηθός ανοίγει μόνο όταν τον ζητήσετε.',
  'low-vision': 'Το κουμπί «Βοηθός» παραμένει διαθέσιμο στην εφαρμογή. Το κουμπί σίγασης ελέγχει πότε ακούει.',
  blind: 'Η εφαρμογή ανοίγει με τον φωνητικό βοηθό σε όλη την οθόνη. Η κανονική λειτουργία μένει ένα κουμπί μακριά.',
}

/** App settings, in the Profile tab. Changes apply at once. */
export function AppSettingsPanel() {
  const settings = useSettings()
  const vibrateId = useId()
  const [confirmReset, setConfirmReset] = useState(false)

  function deleteEverything() {
    savedMedicinesStore.clear()
    settingsStore.clear()
    profileStore.clear() // no profile: the app returns to first-launch setup
    navigate('medicines', { replace: true })
  }

  return (
    <Panel title="Ρυθμίσεις εφαρμογής">
      <div className="settings-list">
        <div className="setting">
          <ChoiceChips
            legend="Βοήθεια φωνής"
            name="setting-assistant-mode"
            type="radio"
            size="sm"
            options={ASSISTANT_MODE_OPTIONS}
            selected={[settings.assistantMode]}
            onChange={(id) => updateSettings({ assistantMode: id as AssistantMode })}
          />
          <p className="field-hint">{ASSISTANT_MODE_HINTS[settings.assistantMode]}</p>
          <Button variant="secondary" onClick={() => navigate('agent')}>
            Άνοιγμα φωνητικού βοηθού
          </Button>
        </div>

        <div className="setting">
          <ChoiceChips
            legend="Προβολή της κάρτας οδηγιών όταν ανοίγει"
            name="setting-card-mode"
            type="radio"
            size="sm"
            options={CARD_MODE_OPTIONS}
            selected={[settings.cardMode]}
            onChange={(id) => updateSettings({ cardMode: id as AppSettings['cardMode'] })}
          />
          <p className="field-hint">
            «Από το προφίλ»: απλή αν έχετε δυσκολία στην κατανόηση, την προσοχή ή τη μνήμη.
          </p>
        </div>

        <label className="setting setting--toggle" htmlFor={vibrateId}>
          <span>
            <span className="setting__label">Δόνηση στη σάρωση</span>
            <span className="field-hint">Το κινητό δονείται όταν αναγνωριστεί το barcode.</span>
          </span>
          <input
            id={vibrateId}
            type="checkbox"
            className="setting__switch"
            checked={settings.vibrate}
            onChange={(e) => updateSettings({ vibrate: e.target.checked })}
          />
        </label>

        <div className="setting">
          <span className="setting__label">Δεδομένα</span>
          <p className="field-hint">
            Το προφίλ και τα φάρμακά σας αποθηκεύονται μόνο σε αυτή τη συσκευή.
          </p>
          {confirmReset ? (
            <div className="setting__confirm" role="alert">
              <p className="setting__label">
                Να διαγραφούν το προφίλ, τα φάρμακα και οι ρυθμίσεις; Δεν αναιρείται.
              </p>
              <div className="setting__confirm-actions">
                <Button variant="secondary" onClick={() => setConfirmReset(false)}>
                  Άκυρο
                </Button>
                <button type="button" className="btn btn--danger" onClick={deleteEverything}>
                  Διαγραφή όλων
                </button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              Διαγραφή όλων των δεδομένων
            </Button>
          )}
        </div>

        <div className="setting">
          <span className="setting__label">Σχετικά</span>
          <p className="field-hint">
            ClearMed ICF · Στοιχεία φαρμάκων από τα επίσημα έγγραφα του ΕΟΦ και του EMA, μέσω{' '}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer">
              drugbase-gr
            </a>{' '}
            (CC BY 4.0).
          </p>
        </div>
      </div>
    </Panel>
  )
}
