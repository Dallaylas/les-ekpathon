import { useId, type KeyboardEvent } from 'react'
import { TEXT_SIZES, TEXT_SIZE_ROW } from './settingsList'
import type { TextSize } from './settingsStore'
import '../../components/ui/rowButton.css'
import './settings.css'

/** The state in words, beside the switch, so it never depends on colour alone. */
export const ON_TEXT = 'Ενεργό'
export const OFF_TEXT = 'Ανενεργό'

export interface SwitchRowProps {
  label: string
  hint: string
  on: boolean
  onChange: (on: boolean) => void
  onFocus?: () => void
  /** Before the label; decoration only. */
  emoji?: string
  /** A picture of the effect, beside the text. */
  image?: { src: string; alt: string; caption?: string }
  /** For voice control (data-voice-id). */
  voiceId?: string
}

/**
 * One switch, shared by Ρυθμίσεις and the first-launch "Τι σας βοηθά;": the
 * whole row is the tap target (at least 48px), with a one-line hint and the
 * state in words (Ενεργό / Ανενεργό) as well as the switch's colour.
 */
export function SwitchRow({ label, hint, on, onChange, onFocus, emoji, image, voiceId }: SwitchRowProps) {
  const id = useId()
  return (
    <label className={`row-button switch-row${image ? ' switch-row--image' : ''}`} htmlFor={id}>
      <span className="row-button__content">
      <span className="switch-row__text">
        <span className="switch-row__label">
          {emoji && (
            <span className="switch-row__emoji" aria-hidden="true">
              {emoji}
            </span>
          )}
          {label}
        </span>
        <span className="switch-row__hint" id={`${id}-hint`}>
          {hint}
        </span>
        {image && (
          <span className="switch-row__figure">
            <img className="switch-row__image" src={image.src} alt={image.alt} loading="lazy" />
            {/* The picture's description, shown and read (the picture then has empty alt). */}
            {image.caption && <span className="switch-row__caption">{image.caption}</span>}
          </span>
        )}
      </span>
      <span className="switch-row__control">
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="setting__switch"
          checked={on}
          aria-describedby={`${id}-hint`}
          data-voice-id={voiceId}
          data-voice-label={voiceId ? label : undefined}
          onChange={(e) => onChange(e.target.checked)}
          onFocus={onFocus}
        />
        <span className={`switch-row__state${on ? ' switch-row__state--on' : ''}`} aria-hidden="true">
          {on ? ON_TEXT : OFF_TEXT}
        </span>
      </span>
      </span>
    </label>
  )
}

/**
 * "Μέγεθος γραμμάτων": three options as a radio group. Each option is drawn
 * at its own size (Κανονικό 18px, Μεγάλο 24.75px, Τεράστιο 31.5px: the body
 * text at 100%, 137.5% and 175%), at least 48px, and shows its state with a
 * check mark and text, not only colour; the arrow keys move between them.
 */
export function TextSizeRow({ value, onChange, onFocus }: { value: TextSize; onChange: (size: TextSize) => void; onFocus?: (size: TextSize) => void }) {
  const id = useId()
  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = TEXT_SIZES[(index + step + TEXT_SIZES.length) % TEXT_SIZES.length]
    onChange(next.id)
    document.getElementById(`${id}-${next.id}`)?.focus()
  }
  return (
    <div className="size-row">
      <span className="switch-row__label" id={`${id}-label`}>
        {TEXT_SIZE_ROW.label}
      </span>
      <span className="switch-row__hint" id={`${id}-hint`}>
        {TEXT_SIZE_ROW.hint}
      </span>
      <div className="size-options" role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}>
        {TEXT_SIZES.map((option, index) => {
          const checked = option.id === value
          return (
            <button
              key={option.id}
              id={`${id}-${option.id}`}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              className="row-button size-option"
              data-voice-id={`text-size-${option.id}`}
              data-voice-label={`${TEXT_SIZE_ROW.label} ${option.label}`}
              onClick={() => onChange(option.id)}
              onFocus={() => onFocus?.(option.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
            >
              <span className="row-button__content">
                <span className="size-option__check" aria-hidden="true">
                  {checked ? '✓' : ''}
                </span>
                <span className={`size-option__label size-option__label--${option.id}`}>{option.label}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
