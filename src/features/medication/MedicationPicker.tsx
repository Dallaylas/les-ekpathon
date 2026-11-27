import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { useMedicines } from '../medicines/medicineStore'
import { searchMedicines } from '../medicines/search'
import {
  formLabel,
  packageLabel,
  packageOptions,
  sameOption,
  substanceLabel,
} from '../medicines/format'
import type { Medicine, Selection } from '../medicines/types'

interface MedicationPickerProps {
  selection: Selection | null
  onSelect: (selection: Selection | null) => void
  onOpenScan: () => void
}

/** Choose the medicine: search the database, or go to the barcode scanner. */
export function MedicationPicker({ selection, onSelect, onOpenScan }: MedicationPickerProps) {
  if (selection) return <SelectedMedicine selection={selection} onSelect={onSelect} />
  return <MedicationSearch onSelect={onSelect} onOpenScan={onOpenScan} />
}

function MedicationSearch({ onSelect, onOpenScan }: Omit<MedicationPickerProps, 'selection'>) {
  const medicines = useMedicines()
  const inputId = useId()
  const [query, setQuery] = useState('')

  function choose(medicine: Medicine) {
    onSelect({ medicine, pkg: packageOptions(medicine)[0], via: 'search' })
  }

  const all = medicines.status === 'ready' ? medicines.db.medicines : []
  const results = query.trim() ? searchMedicines(all, query) : all

  return (
    <>
      <button type="button" className="scan-link" onClick={onOpenScan}>
        <Icon name="camera" size={28} />
        <span>
          <span className="scan-link__label">Σάρωση barcode συσκευασίας</span>
          <span className="scan-link__hint">ή σύρετε προς τα δεξιά</span>
        </span>
      </button>

      <div className="field" role="search">
        <label className="field-label" htmlFor={inputId}>
          Αναζήτηση φαρμάκου
        </label>
        <input
          id={inputId}
          className="input"
          type="search"
          placeholder="Όνομα φαρμάκου ή δραστική ουσία"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {medicines.status === 'loading' && <p className="field-hint">Φόρτωση βάσης φαρμάκων…</p>}
      {medicines.status === 'error' && (
        <p className="field-hint">
          Η βάση φαρμάκων δεν φορτώθηκε.{' '}
          <button type="button" className="text-button" onClick={medicines.retry}>
            Δοκιμάστε ξανά
          </button>
        </p>
      )}

      {medicines.status === 'ready' && (
        <>
          <p className="field-hint" role="status">
            {query.trim()
              ? results.length === 0
                ? 'Δεν βρέθηκε φάρμακο. Η βάση της εφαρμογής έχει προς το παρόν 20 φάρμακα.'
                : `${results.length} ${results.length === 1 ? 'αποτέλεσμα' : 'αποτελέσματα'}`
              : `Όλα τα φάρμακα της βάσης (${all.length})`}
          </p>
          <ul className="med-list">
            {results.map((medicine) => (
              <li key={medicine.id}>
                <button type="button" className="med-option" onClick={() => choose(medicine)}>
                  <span className="med-option__name">{medicine.brand}</span>
                  <span className="med-option__meta">{substanceLabel(medicine)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function SelectedMedicine({
  selection,
  onSelect,
}: {
  selection: Selection
  onSelect: MedicationPickerProps['onSelect']
}) {
  const { medicine, pkg, via } = selection
  const options = packageOptions(medicine)
  const current = options.find((option) => sameOption(option, pkg)) ?? options[0]
  const selectId = useId()

  // Arriving from the scanner: land focus on the medicine that was found.
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (via !== 'barcode') return
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView({ block: 'center' })
  }, [via, medicine.id])

  return (
    <div className="selected-med">
      {via === 'barcode' && (
        <p className="selected-med__found">
          Βρέθηκε από το barcode. Ελέγξτε ότι ταιριάζει με τη συσκευασία σας.
        </p>
      )}
      <h3 ref={headingRef} tabIndex={-1} className="selected-med__name">
        {medicine.brand}
      </h3>
      <p className="selected-med__substance">{substanceLabel(medicine)}</p>

      {options.length > 1 ? (
        <div className="field">
          <label className="field-label" htmlFor={selectId}>
            Μορφή και περιεκτικότητα
          </label>
          <select
            id={selectId}
            className="select"
            value={current.drug_id}
            onChange={(e) => {
              const next = options.find((o) => o.drug_id === e.target.value)
              if (next) onSelect({ medicine, pkg: next, via })
            }}
          >
            {options.map((option) => (
              <option key={option.drug_id} value={option.drug_id}>
                {packageLabel(option)}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="selected-med__package">{packageLabel(pkg)}</p>
      )}

      {via === 'barcode' && pkg.packaging && (
        <p className="field-hint">
          Συσκευασία: {formLabel(pkg.form)}, {pkg.packaging}
        </p>
      )}
      {pkg.market_status.is_discontinued && (
        <p className="selected-med__warning">Αυτή η συσκευασία έχει αποσυρθεί από την αγορά.</p>
      )}

      <button type="button" className="btn btn--secondary" onClick={() => onSelect(null)}>
        Άλλο φάρμακο
      </button>
    </div>
  )
}
