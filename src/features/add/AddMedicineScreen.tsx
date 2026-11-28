import { useEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { WaveHeader } from '../../components/layout/WaveHeader'
import { speaker } from '../../lib/speech'
import { SCAN_SPOKEN, voiceEnabled } from '../scan/scanText'
import { settingsStore } from '../settings/settingsStore'
import { Button } from '../../components/ui/Button'
import { Panel } from '../../components/ui/Panel'
import { navigate, navigateBack } from '../../routing/useRoute'
import { packageLabel } from '../medicines/format'
import type { Selection } from '../medicines/types'
import { MedicationSearch, SelectedMedicine } from '../medication/MedicationPicker'
import { RegimenFields } from '../medication/RegimenFields'
import { EMPTY_REGIMEN, type Regimen } from '../medication/regimen'
import { addSavedMedicine } from '../myMedicines/savedMedicinesStore'
import { ScanPage } from '../scan/ScanPage'
import { MedicineQuestions } from './MedicineQuestions'
import '../medication/medication.css'
import './add.css'

type Step = 'scan' | 'search' | 'confirm' | 'questions'

const TITLES: Record<Step, string> = {
  scan: 'Σάρωση φαρμάκου',
  search: 'Αναζήτηση φαρμάκου',
  confirm: 'Επιβεβαίωση φαρμάκου',
  questions: 'Ερωτήσεις για το φάρμακο',
}

/** Step number shown to the user: identify (scan or search), confirm, questions. */
const STEP_NUMBER: Record<Step, number> = { scan: 1, search: 1, confirm: 2, questions: 3 }

/**
 * Opened by the + button. 1) identify the medicine: camera barcode scan, or
 * search by name; 2) confirm it and pick form/strength; 3) answer the dosage
 * and (placeholder) questions; then save it to My medicines.
 */
export function AddMedicineScreen({ initialSelection = null }: { initialSelection?: Selection | null }) {
  const [step, setStep] = useState<Step>(initialSelection ? 'confirm' : 'scan')
  const [identifyStep, setIdentifyStep] = useState<'scan' | 'search'>('scan')
  const [selection, setSelection] = useState<Selection | null>(initialSelection)
  const [regimen, setRegimen] = useState<Regimen>(EMPTY_REGIMEN)
  const [answers, setAnswers] = useState<Record<string, string>>({})

  // Each step lands focus on its title, so screen readers announce it.
  const headingRef = useRef<HTMLHeadingElement>(null)
  /** The medicine's name, at the top of the confirm and questions steps. */
  const nameRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Confirm: land on the medicine's name, so it is announced first.
    if (step === 'confirm') nameRef.current?.focus({ preventScroll: true })
    else headingRef.current?.focus()
  }, [step])

  // The scan screen speaks its instructions when it opens, if voice is on.
  useEffect(() => {
    if (step !== 'scan') return
    let session: Storage | null = null
    try {
      session = window.sessionStorage
    } catch {
      // storage blocked
    }
    if (!voiceEnabled(session, settingsStore.get().assistantMode)) return
    speaker.speak(SCAN_SPOKEN)
    return () => speaker.stop()
  }, [step])

  function identified(found: Selection) {
    setSelection(found)
    setRegimen(EMPTY_REGIMEN)
    setAnswers({})
    setStep('confirm')
  }

  function goIdentify(how: 'scan' | 'search') {
    setIdentifyStep(how)
    setStep(how)
  }

  function back() {
    if (step === 'questions') setStep('confirm')
    else if (step === 'confirm') setStep(identifyStep)
    else if (step === 'search') goIdentify('scan')
    else navigateBack()
  }

  function save() {
    if (!selection) return
    const id = addSavedMedicine({
      medicine: selection.medicine,
      pkg: selection.pkg,
      via: selection.via,
      regimen,
      answers,
    })
    // Replace the add screen, so Back from the card goes to the list.
    navigate(`medicine/${encodeURIComponent(id)}`, { replace: true })
  }

  const footer =
    step === 'confirm' ? (
      <div className="bottom-bar bottom-bar--stack">
        {/* Confirms the medicine: by voice, it always asks first. */}
        <Button variant="primary" block data-voice-id="confirm-medicine" data-voice-label="Συνέχεια, είναι αυτό το φάρμακο" data-voice-destructive="" onClick={() => setStep('questions')}>
          Συνέχεια
        </Button>
        <Button variant="ghost" block data-voice-id="not-this" data-voice-label="Δεν είναι αυτό, άλλο φάρμακο" onClick={() => setStep(identifyStep)}>
          Δεν είναι αυτό, άλλο φάρμακο
        </Button>
      </div>
    ) : step === 'questions' ? (
      <div className="bottom-bar">
        <Button variant="primary" block data-voice-id="save-medicine" data-voice-label="Αποθήκευση φαρμάκου" data-voice-destructive="" onClick={save}>
          Αποθήκευση φαρμάκου
        </Button>
      </div>
    ) : undefined

  return (
    <MobileShell
      // A new shell per step starts each step scrolled to the top.
      key={step}
      live={step === 'scan'}
      header={
        step === 'scan' ? (
          <WaveHeader title={TITLES.scan} onBack={back} backLabel="Πίσω στην αρχική" headingRef={headingRef} />
        ) : (
          <TopBar title={TITLES[step]} onBack={back} headingRef={headingRef} />
        )
      }
      footer={footer}
    >
      {step === 'scan' && (
        <ScanPage
          active
          onFound={identified}
          onSearchInstead={() => goIdentify('search')}
        />
      )}

      {step !== 'scan' && (
        <div className="screen">
          {/* The name first: large and centred; the details below stay left-aligned. */}
          {(step === 'confirm' || step === 'questions') && selection && (
            <h2 ref={nameRef} tabIndex={-1} className="add-title">
              {selection.medicine.brand}
            </h2>
          )}
          <p className="add-step">
            Βήμα {STEP_NUMBER[step]} από 3
          </p>

          {step === 'search' && (
            <MedicationSearch onSelect={identified} onScanInstead={() => goIdentify('scan')} />
          )}

          {step === 'confirm' && selection && (
            <Panel title="Είναι αυτό το φάρμακό σας;">
              <SelectedMedicine selection={selection} onChange={setSelection} showName={false} />
            </Panel>
          )}

          {step === 'questions' && selection && (
            <>
              <p className="add-summary">{packageLabel(selection.pkg)}</p>
              <Panel title="Δοσολογία" description="Όπως την όρισε ο γιατρός σας. Φτιάχνει το πρόγραμμα στην κάρτα.">
                <RegimenFields value={regimen} onChange={setRegimen} />
              </Panel>
              <Panel title="Λίγες ερωτήσεις" description="Προαιρετικές. Αποθηκεύονται μαζί με το φάρμακο.">
                <MedicineQuestions answers={answers} onChange={setAnswers} />
              </Panel>
            </>
          )}
        </div>
      )}
    </MobileShell>
  )
}
