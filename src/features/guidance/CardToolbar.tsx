import { useEffect } from 'react'
import { Button } from '../../components/ui/Button'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { Icon } from '../../components/ui/Icon'
import { CARD_MODES } from '../../data/placeholders'
import { speaker, speechSupport, useSpeakerState } from '../../lib/speech'
import type { CardMode } from './cardContent'

/** Id of the card element (GuidanceCard) whose visible text "read aloud" speaks. */
const CARD_ELEMENT_ID = 'guidance-card'

interface CardToolbarProps {
  mode: CardMode
  onModeChange: (mode: CardMode) => void
}

/** Simple / detailed switch, and read-aloud of the card (Greek voice, src/lib/speech.ts). */
export function CardToolbar({ mode, onModeChange }: CardToolbarProps) {
  const { speaking } = useSpeakerState()
  const canSpeak = speechSupport().synthesis

  // Leaving the card stops reading it.
  useEffect(() => () => speaker.stop(), [])

  function readAloud() {
    if (speaking) {
      speaker.stop()
      return
    }
    // innerText skips the folded full leaflet, so only what's on screen is read.
    const text = document.getElementById(CARD_ELEMENT_ID)?.innerText
    if (text) speaker.speak(text)
  }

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
      <Button onClick={readAloud} disabled={!canSpeak} aria-pressed={speaking}>
        <Icon name="speaker" size={22} />
        {speaking ? 'Διακοπή ανάγνωσης' : 'Ανάγνωση φωναχτά'}
      </Button>
      {!canSpeak && (
        <p className="field-hint">Η ανάγνωση δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης.</p>
      )}
    </div>
  )
}
