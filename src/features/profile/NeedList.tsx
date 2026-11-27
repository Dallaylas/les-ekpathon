import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { INTENSITY_LEGEND, INTENSITY_LEVELS, NEED_OPTIONS } from '../../data/placeholders'
import { handleIntensitySelect, handleNeedToggle } from '../../handlers/stubs'

export function NeedList() {
  return (
    <>
      <p className="field-hint">Ένταση: {INTENSITY_LEGEND}</p>
      <ul className="need-list">
        {NEED_OPTIONS.map((need) => (
          <li key={need.id} className="need-item">
            <label className="need-item__check">
              <input
                type="checkbox"
                name="needs"
                value={need.id}
                onChange={() => handleNeedToggle(need.id)}
              />
              <span>
                <span className="need-item__label">{need.label}</span>
                <span className="need-item__description">{need.description}</span>
              </span>
            </label>

            <ChoiceChips
              legend={`Ένταση για: ${need.label}`}
              hideLegend
              name={`intensity-${need.id}`}
              type="radio"
              size="sm"
              options={INTENSITY_LEVELS}
              onChange={(level) => handleIntensitySelect(need.id, level)}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
