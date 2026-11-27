import { SAMPLE_MEDICATIONS } from '../../data/placeholders'
import { handleMedicationSelect } from '../../handlers/stubs'

export function SampleMedicationList() {
  return (
    <fieldset className="choice-group">
      <legend className="field-label">Δείγματα φαρμάκων</legend>
      <ul className="med-list">
        {SAMPLE_MEDICATIONS.map((med) => (
          <li key={med.id}>
            <label className="med-option">
              <input
                type="radio"
                name="medication"
                value={med.id}
                onChange={() => handleMedicationSelect(med.id)}
              />
              <span className="med-option__name">{med.name}</span>
              <span className="med-option__meta">
                {med.strength} · {med.form}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
