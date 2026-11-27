import { Button } from '../../components/ui/Button'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { Icon } from '../../components/ui/Icon'
import { CARD_MODES } from '../../data/placeholders'
import { handleReadAloud } from '../../handlers/stubs'
import type { CardMode } from './cardContent'

interface CardToolbarProps {
  mode: CardMode
  onModeChange: (mode: CardMode) => void
}

/** Simple / detailed switch, and read-aloud (stub). */
export function CardToolbar({ mode, onModeChange }: CardToolbarProps) {
  return (
    <div className="card-toolbar">
      <ChoiceChips
        legend="Προβολή κάρτας"
        name="card-mode"
        type="radio"
        size="sm"
        options={CARD_MODES}
        selected={[mode]}
        onChange={(id) => onModeChange(id as CardMode)}
      />
      <Button onClick={handleReadAloud}>
        <Icon name="speaker" size={22} />
        Ανάγνωση φωναχτά
      </Button>
    </div>
  )
}
