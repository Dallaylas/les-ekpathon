import { useId, useState, type ReactNode } from 'react'
import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'
import {
  DOSE_UNITS,
  FREQUENCIES,
  durationFromText,
  durationToText,
  formatDose,
  formatTimes,
  parseDose,
  parseTimes,
  stepDose,
  stepDuration,
  type Dose,
} from './dosageValues'
import type { Regimen } from './regimen'
import './dosage.css'

/** Line icons for the parts of the day. */
const SLOT_ICONS: Record<string, ReactNode> = {
  morning: (
    <>
      <path d="M4 18h16M7 18a5 5 0 0 1 10 0" />
      <path d="M12 6v2M5.6 9.6l1.4 1.4M18.4 9.6 17 11" />
    </>
  ),
  noon: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  evening: (
    <>
      <path d="M4 18h16M7 18a5 5 0 0 1 10 0" />
      <path d="M12 9V5M9.5 7.5 12 10l2.5-2.5" />
    </>
  ),
  night: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
}

function LineIcon({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

const CHECK = <path d="M5 12.5l4.5 4.5L19 7.5" />

/** A large tappable choice; selected shows a green fill and a check mark. */
function Chip({ label, group, pressed, icon, onClick }: { label: string; group: string; pressed: boolean; icon?: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="dose-chip" aria-pressed={pressed} aria-label={`${group}: ${label}`} onClick={onClick}>
      {icon && <LineIcon>{icon}</LineIcon>}
      <span className="dose-chip__label">{label}</span>
      {pressed && (
        <span className="dose-chip__check">
          <LineIcon size={22}>{CHECK}</LineIcon>
        </span>
      )}
    </button>
  )
}

/** − value + with a live value for screen readers. */
function Stepper({ value, onMinus, onPlus, minusLabel, plusLabel }: { value: string; onMinus: () => void; onPlus: () => void; minusLabel: string; plusLabel: string }) {
  return (
    <div className="dose-stepper">
      <button type="button" className="dose-stepper__button" aria-label={minusLabel} onClick={onMinus}>
        <LineIcon size={28}>
          <path d="M5 12h14" />
        </LineIcon>
      </button>
      <span className="dose-stepper__value" aria-live="polite">
        {value}
      </span>
      <button type="button" className="dose-stepper__button" aria-label={plusLabel} onClick={onPlus}>
        <LineIcon size={28}>
          <path d="M12 5v14M5 12h14" />
        </LineIcon>
      </button>
    </div>
  )
}

/**
 * Edits the dosage by touch only: parts of the day, times, frequency, dose
 * and duration steppers, and food. Saves into the same Regimen fields as the
 * form; a dose said in other words is kept unless the stepper is used.
 */
export function DosageEditor({ value, onSave }: { value: Regimen; onSave: (regimen: Regimen) => void }) {
  const [slots, setSlots] = useState<string[]>(value.slots)
  const [times, setTimes] = useState<string[]>(() => parseTimes(value.times))
  const [frequency, setFrequency] = useState(value.frequency ?? '')
  const parsedDose = parseDose(value.dose)
  const [dose, setDose] = useState<Dose | null>(parsedDose)
  const [doseUnit, setDoseUnit] = useState(parsedDose?.unit ?? DOSE_UNITS[0].id)
  const [duration, setDuration] = useState(() => durationFromText(value.duration))
  const [unit, setUnit] = useState(value.unit || DURATION_UNITS[0].id)
  const [meal, setMeal] = useState<string | null>(value.meal)
  const ids = { doseUnit: useId(), durationUnit: useId(), times: useId() }

  function toggleSlot(id: string) {
    setSlots((current) => TIME_SLOTS.map((s) => s.id).filter((s) => (s === id ? !current.includes(s) : current.includes(s))))
  }

  function save() {
    onSave({
      ...value,
      slots,
      times: formatTimes(times),
      frequency,
      dose: dose ? formatDose({ amount: dose.amount, unit: doseUnit }) : value.dose,
      duration: durationToText(duration),
      unit,
      meal,
    })
  }

  return (
    <div className="dose-editor">
      <div className="dose-editor__fields">
        <fieldset className="dose-group">
          <legend className="dose-group__title">Μέρος της ημέρας</legend>
          <div className="dose-chips dose-chips--two">
            {TIME_SLOTS.map((slot) => (
              <Chip
                key={slot.id}
                group="Μέρος της ημέρας"
                label={slot.label}
                icon={SLOT_ICONS[slot.id]}
                pressed={slots.includes(slot.id)}
                onClick={() => toggleSlot(slot.id)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="dose-group">
          <legend className="dose-group__title">Ώρες λήψης</legend>
          <div className="dose-times">
            {times.map((time, i) => (
              <div key={i} className="dose-time">
                <label className="visually-hidden" htmlFor={`${ids.times}-${i}`}>
                  Ώρα λήψης {i + 1}
                </label>
                <input
                  id={`${ids.times}-${i}`}
                  className="dose-time__input"
                  type="time"
                  value={time}
                  onChange={(e) => setTimes((list) => list.map((t, j) => (j === i ? e.target.value : t)))}
                />
                <button
                  type="button"
                  className="dose-time__remove"
                  aria-label={`Αφαίρεση ώρας ${time || i + 1}`}
                  onClick={() => setTimes((list) => list.filter((_, j) => j !== i))}
                >
                  <LineIcon>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </LineIcon>
                </button>
              </div>
            ))}
            <button type="button" className="dose-add-time" onClick={() => setTimes((list) => [...list, '08:00'])}>
              <LineIcon>
                <path d="M12 5v14M5 12h14" />
              </LineIcon>
              Προσθήκη ώρας
            </button>
          </div>
        </fieldset>

        <fieldset className="dose-group">
          <legend className="dose-group__title">Συχνότητα λήψης</legend>
          <div className="dose-chips">
            {FREQUENCIES.map((option) => (
              <Chip
                key={option}
                group="Συχνότητα λήψης"
                label={option}
                pressed={frequency === option}
                onClick={() => setFrequency((current) => (current === option ? '' : option))}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="dose-group">
          <legend className="dose-group__title">Δόση κάθε φορά</legend>
          {!dose && value.dose.trim() && <p className="dose-current">Τρέχουσα δόση: «{value.dose.trim()}»</p>}
          <div className="dose-row">
            <Stepper
              value={dose ? formatDose({ amount: dose.amount, unit: doseUnit }).split(' ')[0] : '–'}
              minusLabel="Μείωση δόσης"
              plusLabel="Αύξηση δόσης"
              onMinus={() => dose && setDose({ ...dose, amount: stepDose(dose.amount, -1) })}
              onPlus={() => setDose(dose ? { ...dose, amount: stepDose(dose.amount, 1) } : { amount: 1, unit: doseUnit })}
            />
            <label className="visually-hidden" htmlFor={ids.doseUnit}>
              Μονάδα δόσης
            </label>
            <select id={ids.doseUnit} className="dose-select" value={doseUnit} onChange={(e) => setDoseUnit(e.target.value)}>
              {DOSE_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset className="dose-group">
          <legend className="dose-group__title">Διάρκεια</legend>
          <div className="dose-row">
            <Stepper
              value={duration > 0 ? String(duration) : 'Συνεχώς'}
              minusLabel="Μείωση διάρκειας"
              plusLabel="Αύξηση διάρκειας"
              onMinus={() => setDuration((d) => stepDuration(d, -1))}
              onPlus={() => setDuration((d) => stepDuration(d, 1))}
            />
            <label className="visually-hidden" htmlFor={ids.durationUnit}>
              Μονάδα διάρκειας
            </label>
            <select id={ids.durationUnit} className="dose-select" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {DURATION_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset className="dose-group">
          <legend className="dose-group__title">Σχέση με το φαγητό</legend>
          <div className="dose-chips dose-chips--two">
            {MEAL_RELATIONS.map((option) => (
              <Chip
                key={option.id}
                group="Σχέση με το φαγητό"
                label={option.label}
                pressed={meal === option.id}
                onClick={() => setMeal((current) => (current === option.id ? null : option.id))}
              />
            ))}
          </div>
        </fieldset>
      </div>

      <div className="dose-editor__save">
        <button type="button" className="cta-primary" aria-label="Αποθήκευση δοσολογίας" onClick={save}>
          Αποθήκευση
        </button>
      </div>
    </div>
  )
}
