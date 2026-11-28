import { Icon } from '../../components/ui/Icon'
import { RowButton } from '../../components/ui/RowButton'
import { MEAL_RELATIONS, TIME_SLOTS } from '../../data/placeholders'
import { navigate } from '../../routing/useRoute'
import { packageLabel } from '../medicines/format'
import { useSavedMedicines, type SavedMedicine } from './savedMedicinesStore'
import './myMedicines.css'

const PILL = 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM7 10l7 7'

function PillIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PILL} />
    </svg>
  )
}

/** The badges under a medicine: dose, parts of the day, food. */
function badges(saved: SavedMedicine): string[] {
  const { dose, slots, meal } = saved.regimen
  return [
    dose.trim(),
    ...slots.map((id) => TIME_SLOTS.find((s) => s.id === id)?.label ?? id),
    MEAL_RELATIONS.find((m) => m.id === meal)?.label ?? '',
  ].filter(Boolean)
}

/** Home content: the saved medicines as a plain list, or the empty state. Tapping one opens its instructions. */
export function MyMedicinesPage() {
  const saved = useSavedMedicines()

  if (saved.length === 0) {
    return (
      <div className="my-meds-empty">
        <span className="my-meds-empty__icon">
          <PillIcon size={36} />
        </span>
        <h2 className="my-meds-empty__title">Δεν έχετε προσθέσει φάρμακα</h2>
        <RowButton icon={<Icon name="plus" />} title="Προσθήκη φαρμάκου" voice={{ id: 'add-medicine' }} onClick={() => navigate('add')} />
      </div>
    )
  }

  return (
    <ul className="my-meds">
      {saved.map((item) => {
        const tags = badges(item)
        return (
          <li key={item.id}>
            <RowButton
              icon={<PillIcon size={24} />}
              title={item.medicine.brand}
              voice={{ id: `medicine-${item.id}` }}
              onClick={() => navigate(`medicine/${encodeURIComponent(item.id)}`)}
            >
              <span className="my-med__meta">{packageLabel(item.pkg)}</span>
              {tags.length > 0 && (
                <span className="my-med__badges">
                  {tags.map((tag) => (
                    <span key={tag} className="my-med__badge">
                      {tag}
                    </span>
                  ))}
                </span>
              )}
            </RowButton>
          </li>
        )
      })}
    </ul>
  )
}
