import { useId } from 'react'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'
import type { Regimen } from './regimen'

interface RegimenFieldsProps {
  value: Regimen
  onChange: (regimen: Regimen) => void
}

/** The prescribed dosage: times, dose, food, duration. The card's schedule comes from it. */
export function RegimenFields({ value, onChange }: RegimenFieldsProps) {
  const doseId = useId()
  const durationId = useId()
  const unitId = useId()
  const set = (patch: Partial<Regimen>) => onChange({ ...value, ...patch })

  function toggleSlot(id: string) {
    const on = value.slots.includes(id) ? value.slots.filter((s) => s !== id) : [...value.slots, id]
    set({ slots: TIME_SLOTS.map((slot) => slot.id).filter((slotId) => on.includes(slotId)) })
  }

  return (
    <div className="regimen-form">
      <ChoiceChips
        legend="Ώρες λήψης"
        name="time-slots"
        type="checkbox"
        options={TIME_SLOTS}
        selected={value.slots}
        onChange={toggleSlot}
      />

      <div className="field">
        <label className="field-label" htmlFor={doseId}>
          Δόση κάθε φορά
        </label>
        <input
          id={doseId}
          className="input"
          type="text"
          placeholder="π.χ. 1 δισκίο"
          value={value.dose}
          onChange={(e) => set({ dose: e.target.value })}
        />
      </div>

      <ChoiceChips
        legend="Σχέση με το φαγητό"
        name="meal-relation"
        type="radio"
        options={MEAL_RELATIONS}
        selected={value.meal ? [value.meal] : []}
        onChange={(id) => set({ meal: id })}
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
              value={value.duration}
              onChange={(e) => set({ duration: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="visually-hidden" htmlFor={unitId}>
              Μονάδα
            </label>
            <select
              id={unitId}
              className="select"
              value={value.unit}
              onChange={(e) => set({ unit: e.target.value })}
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
    </div>
  )
}
