import { useEffect, useId, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { WaveHeader } from '../../components/layout/WaveHeader'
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
  switchPatch,
  switchStates,
  textSizePatch,
  textSizeState,
  type SwitchDef,
} from '../settings/settingsList'
import type { TextSize } from '../settings/settingsStore'
import { settingsStore, updateSettings, useSettings } from '../settings/settingsStore'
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
    <MobileShell header={<WaveHeader title="Ρυθμίσεις" onBack={navigateBack} headingRef={headingRef} />}>
      <div className="screen settings-screen">
        <ViewPicker
          view={readerView}
          onSelect={(view) => updateSettings({ readerView: view })}
          onReset={settings.readerView ? () => updateSettings({ readerView: undefined }) : undefined}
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
                <SwitchRow item={item} on={states[item.id]} onChange={(on) => toggle(item, on)} onFocus={() => speakState(item, states[item.id])} />
              </li>
            )
          })}
        </ul>

        <div className="settings-delete">
          {confirmReset ? (
            <div className="setting__confirm" role="alert">
              <p className="setting__label">Να διαγραφούν το προφίλ, τα φάρμακα και οι ρυθμίσεις; Δεν αναιρείται.</p>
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
            <Button variant="secondary" block onClick={() => setConfirmReset(true)}>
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

/** One switch: the whole row is the tap target (at least 48px), with a one-line hint. */
function SwitchRow({ item, on, onChange, onFocus }: { item: SwitchDef; on: boolean; onChange: (on: boolean) => void; onFocus: () => void }) {
  const id = useId()
  return (
    <label className="row-button switch-row" htmlFor={id}>
      <span className="row-button__content">
        <span className="switch-row__text">
          <span className="switch-row__label">{item.label}</span>
          <span className="switch-row__hint" id={`${id}-hint`}>
            {item.hint}
          </span>
        </span>
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="setting__switch"
          checked={on}
          aria-describedby={`${id}-hint`}
          onChange={(e) => onChange(e.target.checked)}
          onFocus={onFocus}
        />
      </span>
    </label>
  )
}

/**
 * "Μέγεθος γραμμάτων": three options as a radio group. Each is at least 48px
 * and shows its state with a check mark and text, not only colour; the arrow
 * keys move between them, as in any radio group.
 */
function TextSizeRow({ value, onChange, onFocus }: { value: TextSize; onChange: (size: TextSize) => void; onFocus: (size: TextSize) => void }) {
  const id = useId()
  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = TEXT_SIZES[(index + step + TEXT_SIZES.length) % TEXT_SIZES.length]
    onChange(next.id)
    document.getElementById(`${id}-${next.id}`)?.focus()
  }
  return (
    <div className="size-row">
      <span className="switch-row__label" id={`${id}-label`}>
        {TEXT_SIZE_ROW.label}
      </span>
      <span className="switch-row__hint" id={`${id}-hint`}>
        {TEXT_SIZE_ROW.hint}
      </span>
      <div className="size-options" role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}>
        {TEXT_SIZES.map((option, index) => {
          const checked = option.id === value
          return (
            <button
              key={option.id}
              id={`${id}-${option.id}`}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              className="row-button size-option"
              onClick={() => onChange(option.id)}
              onFocus={() => onFocus(option.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
            >
              <span className="row-button__content">
                <span className="size-option__check" aria-hidden="true">
                  {checked ? '✓' : ''}
                </span>
                <span className={`size-option__label size-option__label--${option.id}`}>{option.label}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
