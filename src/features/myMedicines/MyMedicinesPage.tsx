import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'
import { navigate } from '../../routing/useRoute'
import { packageLabel } from '../medicines/format'
import { useSavedMedicines, type SavedMedicine } from './savedMedicinesStore'
import './myMedicines.css'

/** "Πρωί, Βράδυ · 1 δισκίο · Μετά το φαγητό", or a prompt when no times are set. */
function scheduleLine(saved: SavedMedicine): string {
  const { slots, dose, meal } = saved.regimen
  const parts = [
    slots.map((id) => TIME_SLOTS.find((s) => s.id === id)?.label ?? id).join(', '),
    dose.trim(),
    MEAL_RELATIONS.find((m) => m.id === meal)?.label ?? '',
  ].filter(Boolean)
  return slots.length ? parts.join(' · ') : 'Χωρίς ώρες λήψης'
}

/** Left tab: the medicines saved on this device. */
export function MyMedicinesPage() {
  const saved = useSavedMedicines()

  if (saved.length === 0) {
    return (
      <div className="screen my-meds-empty">
        <span className="my-meds-empty__icon" aria-hidden="true">
          <Icon name="pill" size={40} />
        </span>
        <h2>Δεν έχετε προσθέσει φάρμακα</h2>
        <p className="screen__intro">
          Πατήστε το <strong>+</strong> στο κάτω μέρος για να σαρώσετε το barcode της συσκευασίας
          ή να αναζητήσετε το φάρμακο.
        </p>
        <Button variant="primary" onClick={() => navigate('add')}>
          <Icon name="plus" size={22} />
          Προσθήκη φαρμάκου
        </Button>
      </div>
    )
  }

  return (
    <div className="screen">
      <p className="screen__intro">
        {saved.length === 1 ? '1 φάρμακο' : `${saved.length} φάρμακα`}, αποθηκευμένα σε αυτή τη
        συσκευή. Πατήστε ένα για την κάρτα οδηγιών του.
      </p>
      <ul className="my-meds">
        {saved.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="my-med"
              onClick={() => navigate(`medicine/${encodeURIComponent(item.id)}`)}
            >
              <span className="my-med__icon" aria-hidden="true">
                <Icon name="pill" size={26} />
              </span>
              <span className="my-med__text">
                <span className="my-med__name">{item.medicine.brand}</span>
                <span className="my-med__meta">{packageLabel(item.pkg)}</span>
                <span className="my-med__schedule">{scheduleLine(item)}</span>
              </span>
              <span className="my-med__chevron" aria-hidden="true">
                <Icon name="chevron" size={24} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
