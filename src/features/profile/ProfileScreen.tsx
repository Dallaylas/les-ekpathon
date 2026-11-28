import { useEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { Button } from '../../components/ui/Button'
import { speaker } from '../../lib/speech'
import { navigate, navigateBack } from '../../routing/useRoute'
import type { Profile } from '../../types'
import { chatStore } from '../agent/chatStore'
import { ViewPicker } from '../guidance/ViewPicker'
import type { ReaderViewId } from '../guidance/readerView'
import { SOURCE_URL } from '../medicines/medicineStore'
import { savedMedicinesStore } from '../myMedicines/savedMedicinesStore'
import {
  DELETE_ALL_LABEL,
  SETTINGS_ORDER,
  SWITCHES,
  TEXT_SIZES,
  TEXT_SIZE_ROW,
  deleteAllData,
  readerViewPatch,
  switchPatch,
  switchStates,
  textSizePatch,
  textSizeState,
  type SwitchDef,
} from '../settings/settingsList'
import type { TextSize } from '../settings/settingsStore'
import { settingsStore, updateSettings, useSettings } from '../settings/settingsStore'
import { SwitchRow, TextSizeRow } from '../settings/SettingsRows'
import { profileStore } from './profileStore'
import '../../components/ui/rowButton.css'
import '../settings/settings.css'

/**
 * Settings, from the Profile button on Home: on/off switches, the three-step
 * text size ("Μέγεθος γραμμάτων"), and
 * "Διαγραφή όλων των δεδομένων". The functioning profile is set at first
 * launch and is not edited here.
 */
export function ProfileScreen({ profile, readerView }: { profile: Profile; readerView: ReaderViewId }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])
  const settings = useSettings()
  const states = switchStates(settings, profile)
  const textSize = textSizeState(settings, profile)

  /** "Μέγεθος γραμμάτων": saves the choice and, with voice help on, says it. */
  function chooseSize(size: TextSize) {
    updateSettings(textSizePatch(size))
    speakSize(size)
  }
  function speakSize(size: TextSize) {
    const label = TEXT_SIZES.find((option) => option.id === size)!.label
    if (settingsStore.get().assistantMode !== 'off') speaker.speak(`${TEXT_SIZE_ROW.label}: ${label}.`)
  }
  const [confirmReset, setConfirmReset] = useState(false)

  /** With voice help on, the switch and its state are spoken (screen readers announce them anyway). */
  function speakState(item: SwitchDef, on: boolean) {
    if (settingsStore.get().assistantMode !== 'off') speaker.speak(`${item.label}, ${on ? 'ενεργό' : 'ανενεργό'}.`)
  }

  function toggle(item: SwitchDef, on: boolean) {
    updateSettings(switchPatch(item.id, on, settingsStore.get()))
    speakState(item, on)
  }

  function deleteEverything() {
    // No profile: the app returns to first-launch setup.
    deleteAllData([savedMedicinesStore, chatStore, settingsStore, profileStore])
    navigate('medicines', { replace: true })
  }

  return (
    <MobileShell header={{ title: 'Ρυθμίσεις', onBack: navigateBack, headingRef }}>
      <div className="screen settings-screen">
        <ViewPicker
          view={readerView}
          onSelect={(view) => updateSettings(readerViewPatch(view))}
          onReset={settings.readerView || settings.highContrast !== undefined ? () => updateSettings(readerViewPatch()) : undefined}
        />
        <ul className="switch-list">
          {SETTINGS_ORDER.map((id) => {
            if (id === 'textSize') {
              return (
                <li key={id}>
                  <TextSizeRow value={textSize} onChange={chooseSize} onFocus={speakSize} />
                </li>
              )
            }
            const item = SWITCHES.find((s) => s.id === id)!
            return (
              <li key={id}>
                <SwitchRow
                  label={item.label}
                  hint={item.hint}
                  emoji={item.emoji}
                  voiceId={`setting-${item.id}`}
                  on={states[item.id]}
                  onChange={(on) => toggle(item, on)}
                  onFocus={() => speakState(item, states[item.id])}
                />
              </li>
            )
          })}
        </ul>

        <div className="settings-delete">
          {confirmReset ? (
            <div className="setting__confirm" role="alert">
              <p className="setting__label">Να διαγραφούν το προφίλ, τα φάρμακα και οι ρυθμίσεις; Δεν αναιρείται.</p>
              <div className="setting__confirm-actions">
                <Button variant="secondary" data-voice-id="delete-all-cancel" data-voice-label="Άκυρο" onClick={() => setConfirmReset(false)}>
                  Άκυρο
                </Button>
                <button
                  type="button"
                  className="btn btn--danger"
                  data-voice-id="delete-all-yes"
                  data-voice-label="Διαγραφή όλων"
                  data-voice-destructive=""
                  onClick={deleteEverything}
                >
                  Διαγραφή όλων
                </button>
              </div>
            </div>
          ) : (
            <Button
              variant="secondary"
              block
              data-voice-id="delete-all"
              data-voice-label={DELETE_ALL_LABEL}
              data-voice-destructive=""
              onClick={() => setConfirmReset(true)}
            >
              {DELETE_ALL_LABEL}
            </Button>
          )}
        </div>

        {/* Required by the data licence: credit the source. */}
        <p className="field-hint settings-credit">
          Στοιχεία φαρμάκων από τα επίσημα έγγραφα του ΕΟΦ και του EMA, μέσω{' '}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer">
            drugbase-gr
          </a>{' '}
          (CC BY 4.0).
        </p>
      </div>
    </MobileShell>
  )
}
