import { useEffect, useRef, useState } from 'react'
import { MobileShell } from '../../components/layout/MobileShell'
import { TopBar } from '../../components/layout/TopBar'
import { Disclaimer } from '../../components/layout/Disclaimer'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Panel } from '../../components/ui/Panel'
import { navigate, navigateBack } from '../../routing/useRoute'
import type { Profile } from '../../types'
import { answeredQuestions } from '../add/questions'
import { CardToolbar } from '../guidance/CardToolbar'
import { DosageSheet } from '../medication/DosageSheet'
import { ReminderSection } from '../medication/ReminderSection'
import { EasyInteractionView } from '../guidance/EasyInteractionView'
import { easyInteractionSections } from '../guidance/easyInteractionSections'
import { GuidanceCard } from '../guidance/GuidanceCard'
import { LeafletDemoScreen } from '../guidance/LeafletDemoScreen'
import type { CardMode } from '../guidance/cardContent'
import { leafletDemoForPackage } from '../guidance/leafletDemo'
import type { ReaderViewId } from '../guidance/readerView'
import { pickPatientLeaflet, useLeaflet } from '../medicines/leaflet'
import { SOURCE_URL } from '../medicines/medicineStore'
import { defaultCardMode, useSettings } from '../settings/settingsStore'
import { removeSavedMedicine, useSavedMedicines } from './savedMedicinesStore'
import '../guidance/guidance.css'
import './myMedicines.css'

const dateFormat = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'long', year: 'numeric' })

/** One saved medicine: its instructions first; the dosage in a bottom sheet (DosageSheet); the answers and delete. */
export function MedicineDetailScreen({ id, profile, view }: {
  id: string
  profile: Profile
  view: ReaderViewId
}) {
  const saved = useSavedMedicines().find((item) => item.id === id) ?? null
  const settings = useSettings()
  const [mode, setMode] = useState<CardMode>(() => defaultCardMode(settings, profile))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const demoBarcode = saved && leafletDemoForPackage(saved)?.pkg.barcode
  const leaflet = useLeaflet(demoBarcode ? null : saved?.medicine.leaflet ?? null)

  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])

  function remove() {
    navigate('medicines', { replace: true })
    removeSavedMedicine(id)
  }

  if (!saved) {
    return (
      <MobileShell header={<TopBar title="Φάρμακο" onBack={navigateBack} headingRef={headingRef} />}>
        <div className="screen">
          <p>Αυτό το φάρμακο δεν υπάρχει πια στη λίστα σας.</p>
          <Button variant="primary" onClick={() => navigate('medicines', { replace: true })}>
            Τα φάρμακά μου
          </Button>
        </div>
      </MobileShell>
    )
  }

  const answers = answeredQuestions(saved.answers)

  const savedDetails = (
    <>
      <ReminderSection saved={saved} />
      {answers.length > 0 && (
        <Panel title="Οι απαντήσεις σας">
          <dl className="answers">
            {answers.map((item) => (
              <div key={item.id} className="answers__row">
                <dt>{item.label}</dt>
                <dd>{item.answer}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}

      <p className="field-hint">
        Προστέθηκε στις {dateFormat.format(new Date(saved.savedAt))}
        {saved.via === 'barcode' ? ', με σάρωση barcode.' : ', με αναζήτηση.'}
      </p>

      <div className="delete-zone">
        {confirmDelete ? (
          <>
            <p className="delete-zone__question" role="alert">
              Να αφαιρεθεί το {saved.medicine.brand} από τα φάρμακά σας;
            </p>
            <div className="delete-zone__actions">
              <Button variant="secondary" data-voice-id="remove-cancel" data-voice-label="Άκυρο" onClick={() => setConfirmDelete(false)}>
                Άκυρο
              </Button>
              <button
                type="button"
                className="btn btn--danger"
                data-voice-id="remove-medicine-yes"
                data-voice-label="Ναι, αφαίρεση"
                data-voice-destructive=""
                onClick={remove}
              >
                Ναι, αφαίρεση
              </button>
            </div>
          </>
        ) : (
          <Button
            variant="ghost"
            data-voice-id="remove-medicine"
            data-voice-label="Αφαίρεση από τα φάρμακά μου"
            data-voice-destructive=""
            onClick={() => setConfirmDelete(true)}
          >
            <Icon name="trash" size={22} />
            Αφαίρεση από τα φάρμακά μου
          </Button>
        )}
      </div>

      <Disclaimer />
    </>
  )

  if (demoBarcode) {
    return (
      <LeafletDemoScreen
        barcode={demoBarcode}
        regimen={saved.regimen}
        view={view}
      >
        <div className="reader-saved-details has-dosage-handle">{savedDetails}</div>
        <DosageSheet saved={saved} />
      </LeafletDemoScreen>
    )
  }

  const header = <TopBar title={saved.medicine.brand} onBack={navigateBack} headingRef={headingRef} />
  const doc = leaflet.status === 'ready' ? pickPatientLeaflet(leaflet.docs, saved.pkg) : null
  if (doc && view === 'easy-interaction') {
    return (
      <EasyInteractionView
        key={id}
        fixedHeader={header}
        introduction={
          <>
            <ReminderSection saved={saved} />
            <DosageSheet saved={saved} />
          </>
        }
        sections={easyInteractionSections(doc, saved.regimen)}
      />
    )
  }

  return (
    <MobileShell header={header}>
      <div className="screen has-dosage-handle">
        <CardToolbar mode={mode} onModeChange={setMode} />
        <GuidanceCard
          selection={{ medicine: saved.medicine, pkg: saved.pkg, via: saved.via }}
          regimen={saved.regimen}
          mode={mode}
          leaflet={leaflet}
          sourceUrl={SOURCE_URL}
        />
        {savedDetails}
        <DosageSheet saved={saved} />
      </div>
    </MobileShell>
  )
}
