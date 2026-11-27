import { Button } from '../../components/ui/Button'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { CARD_MODES } from '../../data/placeholders'
import { handleModeChange, handleReadAloud } from '../../handlers/stubs'

/** Display-mode switch and read-aloud control (both stubs). */
export function CardToolbar() {
  return (
    <div className="card-toolbar">
      <ChoiceChips
        legend="Προβολή κάρτας"
        name="card-mode"
        type="radio"
        size="sm"
        options={CARD_MODES}
        onChange={handleModeChange}
      />
      <Button onClick={handleReadAloud}>
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
        </svg>
        Ανάγνωση φωναχτά
      </Button>
    </div>
  )
}
