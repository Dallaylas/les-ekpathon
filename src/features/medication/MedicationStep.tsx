import { Panel } from '../../components/ui/Panel'
import { Button } from '../../components/ui/Button'
import { StepActions } from '../../components/layout/StepActions'
import { MedicationSearch } from './MedicationSearch'
import { SampleMedicationList } from './SampleMedicationList'
import { ScanOptions } from './ScanOptions'
import { RegimenForm } from './RegimenForm'
import './medication.css'

interface MedicationStepProps {
  onBack: () => void
  onCreate: () => void
}

export function MedicationStep({ onBack, onCreate }: MedicationStepProps) {
  return (
    <>
      <p className="step-intro">
        Βρείτε το φάρμακο ή σαρώστε το φύλλο οδηγιών, και συμπληρώστε τη δοσολογία που
        σας έδωσε ο γιατρός.
      </p>

      <Panel title="Επιλογή φαρμάκου">
        <MedicationSearch />
        <SampleMedicationList />
      </Panel>

      <Panel title="Σάρωση φύλλου οδηγιών" description="Ή προσθέστε το φύλλο οδηγιών της συσκευασίας.">
        <ScanOptions />
      </Panel>

      <Panel title="Δοσολογία" description="Όπως την όρισε ο γιατρός σας.">
        <RegimenForm onCreate={onCreate} />
      </Panel>

      <StepActions>
        <Button variant="ghost" onClick={onBack}>
          ← Πίσω στο προφίλ
        </Button>
      </StepActions>
    </>
  )
}
