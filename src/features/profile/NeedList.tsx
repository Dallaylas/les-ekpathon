import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { INTENSITY_LEGEND, INTENSITY_LEVELS, NEED_OPTIONS } from '../../data/placeholders'
import type { Intensity, NeedId, Profile } from '../../types'

interface NeedListProps {
  profile: Profile
  onChange: (profile: Profile) => void
}

export function NeedList({ profile, onChange }: NeedListProps) {
  function setNeed(id: NeedId, level: Intensity | undefined) {
    const needs = { ...profile.needs }
    if (level) needs[id] = level
    else delete needs[id]
    onChange({ needs })
  }

  return (
    <>
      <p className="field-hint">Ένταση: {INTENSITY_LEGEND}</p>
      <ul className="need-list">
        {NEED_OPTIONS.map((need) => {
          const level = profile.needs[need.id]
          return (
            <li key={need.id} className="need-item">
              <label className="need-item__check">
                <input
                  type="checkbox"
                  name="needs"
                  value={need.id}
                  checked={level !== undefined}
                  onChange={(e) => setNeed(need.id, e.target.checked ? 1 : undefined)}
                />
                <span>
                  <span className="need-item__label">{need.label}</span>
                  <span className="need-item__description">{need.description}</span>
                </span>
              </label>

              {/* Picking an intensity also ticks the need. */}
              <ChoiceChips
                legend={`Ένταση για: ${need.label}`}
                hideLegend
                name={`intensity-${need.id}`}
                type="radio"
                size="sm"
                options={INTENSITY_LEVELS}
                selected={level ? [String(level)] : []}
                onChange={(id) => setNeed(need.id, Number(id) as Intensity)}
              />
            </li>
          )
        })}
      </ul>
    </>
  )
}
