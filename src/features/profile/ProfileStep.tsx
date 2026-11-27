import { Panel } from '../../components/ui/Panel'
import { Button } from '../../components/ui/Button'
import { StepActions } from '../../components/layout/StepActions'
import { PresetRow } from './PresetRow'
import { NeedList } from './NeedList'
import './profile.css'

interface ProfileStepProps {
  onNext: () => void
}

export function ProfileStep({ onNext }: ProfileStepProps) {
  return (
    <>
      <p className="step-intro">
        Επιλέξτε τι δυσκολεύει τον χρήστη, ώστε η κάρτα οδηγιών να προσαρμοστεί σε αυτόν.
      </p>

      <Panel title="Γρήγορη επιλογή" description="Ξεκινήστε από ένα έτοιμο προφίλ.">
        <PresetRow />
      </Panel>

      <Panel
        title="Ανάγκες χρήστη"
        description="Σημειώστε κάθε ανάγκη που ισχύει και επιλέξτε την ένταση."
      >
        <NeedList />
      </Panel>

      <StepActions>
        <span />
        <Button variant="primary" onClick={onNext}>
          Συνέχεια
        </Button>
      </StepActions>
    </>
  )
}
