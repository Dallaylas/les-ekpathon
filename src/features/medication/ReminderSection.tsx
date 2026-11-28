import { useId } from 'react'
import { updateSavedMedicine, type SavedMedicine } from '../myMedicines/savedMedicinesStore'
import { REMINDER_DEMO, REMINDER_NOTE, reminderTimes, withOn, withTime } from './reminders'
import '../settings/settings.css'
import './dosage.css'

/**
 * "Υπενθύμιση" on the medicine card (demo): an on/off switch and one time per
 * saved part of the day, proposed from the user's own schedule and editable.
 * Saved with the medicine. No notification is scheduled.
 */
export function ReminderSection({ saved }: { saved: SavedMedicine }) {
  const id = useId()
  const on = saved.reminder?.on ?? false
  const times = reminderTimes(saved.regimen.slots, saved.reminder)

  return (
    <section className="reminder" aria-labelledby={`${id}-title`}>
      <label className="switch-row" htmlFor={`${id}-on`}>
        <span className="switch-row__text">
          <span className="switch-row__label" id={`${id}-title`}>
            Υπενθύμιση
          </span>
          <span className="switch-row__hint">{REMINDER_DEMO}</span>
        </span>
        <input
          id={`${id}-on`}
          type="checkbox"
          role="switch"
          className="setting__switch"
          checked={on}
          onChange={(e) => updateSavedMedicine(saved.id, { reminder: withOn(saved.reminder, e.target.checked) })}
        />
      </label>

      {on &&
        (times.length ? (
          <ul className="reminder__times">
            {times.map((item) => (
              <li key={item.slot} className="reminder__time">
                <label htmlFor={`${id}-${item.slot}`}>{item.label}</label>
                <input
                  id={`${id}-${item.slot}`}
                  className="dose-time__input"
                  type="time"
                  value={item.time}
                  onChange={(e) =>
                    updateSavedMedicine(saved.id, { reminder: withTime(saved.reminder, item.slot, e.target.value) })
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="field-hint">Ορίστε πρώτα μέρος της ημέρας στη Δοσολογία.</p>
        ))}
      <p className="field-hint">{REMINDER_NOTE}</p>
    </section>
  )
}
