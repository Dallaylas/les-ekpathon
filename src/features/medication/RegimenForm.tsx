import { useId, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'
import {
  handleCreateCard,
  handleDoseChange,
  handleDurationChange,
  handleDurationUnitChange,
  handleMealRelationSelect,
  handleTimeSlotToggle,
} from '../../handlers/stubs'

interface RegimenFormProps {
  /** Moves to the card step. Building the card itself is handleCreateCard (stub). */
  onCreate: () => void
}

export function RegimenForm({ onCreate }: RegimenFormProps) {
  const doseId = useId()
  const durationId = useId()
  const unitId = useId()

  function submit(event: FormEvent) {
    event.preventDefault()
    handleCreateCard()
    onCreate()
  }

  return (
    <form className="regimen-form" onSubmit={submit}>
      <ChoiceChips
        legend="Ώρες λήψης"
        name="time-slots"
        type="checkbox"
        options={TIME_SLOTS}
        onChange={handleTimeSlotToggle}
      />

      <div className="field">
        <label className="field-label" htmlFor={doseId}>
          Δόση
        </label>
        <input
          id={doseId}
          className="input"
          type="text"
          placeholder="π.χ. 1 δισκίο"
          onChange={(e) => handleDoseChange(e.target.value)}
        />
      </div>

      <ChoiceChips
        legend="Σχέση με το φαγητό"
        name="meal-relation"
        type="radio"
        options={MEAL_RELATIONS}
        onChange={handleMealRelationSelect}
      />

      <fieldset className="choice-group">
        <legend className="field-label">Διάρκεια</legend>
        <div className="duration-row">
          <div className="field">
            <label className="visually-hidden" htmlFor={durationId}>
              Αριθμός
            </label>
            <input
              id={durationId}
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="π.χ. 7"
              onChange={(e) => handleDurationChange(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="visually-hidden" htmlFor={unitId}>
              Μονάδα
            </label>
            <select
              id={unitId}
              className="select"
              defaultValue={DURATION_UNITS[0].id}
              onChange={(e) => handleDurationUnitChange(e.target.value)}
            >
              {DURATION_UNITS.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <Button type="submit" variant="primary" block>
        Δημιουργία κάρτας
      </Button>
    </form>
  )
}
