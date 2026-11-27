import type { Option } from '../../types'
import './ui.css'

interface ChoiceChipsProps {
  legend: string
  /** Hide the legend visually but keep it for screen readers. */
  hideLegend?: boolean
  /** Shared input name. Radios need a unique one per group. */
  name: string
  type: 'checkbox' | 'radio'
  options: readonly Option[]
  onChange: (optionId: string) => void
  size?: 'md' | 'sm'
}

/**
 * A group of native checkboxes or radios styled as large tappable chips.
 * Native inputs keep their own checked state, so no React state is needed.
 */
export function ChoiceChips({
  legend,
  hideLegend = false,
  name,
  type,
  options,
  onChange,
  size = 'md',
}: ChoiceChipsProps) {
  return (
    <fieldset className="choice-group">
      <legend className={hideLegend ? 'visually-hidden' : 'field-label'}>{legend}</legend>
      <div className={`chips chips--${size}`}>
        {options.map((option) => (
          <label key={option.id} className="chip">
            <input
              className="chip__input"
              type={type}
              name={name}
              value={option.id}
              onChange={() => onChange(option.id)}
            />
            <span className="chip__label">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
