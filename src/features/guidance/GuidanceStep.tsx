import { Button } from '../../components/ui/Button'
import { StepActions } from '../../components/layout/StepActions'
import { CardToolbar } from './CardToolbar'
import { GuidanceCard } from './GuidanceCard'
import './guidance.css'

interface GuidanceStepProps {
  onBack: () => void
}

export function GuidanceStep({ onBack }: GuidanceStepProps) {
  return (
    <>
      <CardToolbar />
      <GuidanceCard />
      <StepActions>
        <Button variant="ghost" onClick={onBack}>
          ← Αλλαγή φαρμάκου ή δοσολογίας
        </Button>
      </StepActions>
    </>
  )
}
