import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { leafletDemoMedicines } from '../guidance/leafletDemo'
import { useMedicines } from '../medicines/medicineStore'
import { allMedicinesHeading, firstAlphabetical, searchMedicines } from '../medicines/search'
import {
  formLabel,
  packageLabel,
  packageOptions,
  sameOption,
  substanceLabel,
} from '../medicines/format'
import type { Medicine, Selection } from '../medicines/types'

interface MedicationSearchProps {
  onSelect: (selection: Selection) => void
  /** Shows a "scan instead" button when given. */
  onScanInstead?: () => void
}

/** Find a medicine by name or active substance (Greek or Latin letters). */
export function MedicationSearch({ onSelect, onScanInstead }: MedicationSearchProps) {
  const medicines = useMedicines()
  const inputId = useId()
  const [query, setQuery] = useState('')

  function choose(medicine: Medicine) {
    onSelect({ medicine, pkg: packageOptions(medicine)[0], via: 'search' })
  }

  const all = medicines.status === 'ready' ? medicines.db.medicines : leafletDemoMedicines
  const searching = query.trim() !== ''
  // Before a search: the first five by name (Greek order, ignoring accents), display only.
  const results = searching ? searchMedicines(all, query) : firstAlphabetical(all)

  return (
    <>
      <div className="field" role="search">
        <label className="field-label" htmlFor={inputId}>
          Όνομα φαρμάκου ή δραστική ουσία
        </label>
        <input
          id={inputId}
          className="input"
          type="search"
          data-voice-id="search-field"
          data-voice-label="Πεδίο αναζήτησης"
          placeholder="π.χ. Concerta ή Aricept"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {onScanInstead && (
        <button type="button" className="scan-link" data-voice-id="scan-instead" data-voice-label="Σάρωση barcode" onClick={onScanInstead}>
          <Icon name="camera" size={28} />
          <span>
            <span className="scan-link__label">Σάρωση barcode αντί για αναζήτηση</span>
            <span className="scan-link__hint">Με την κάμερα, από τη συσκευασία</span>
          </span>
        </button>
      )}

      {medicines.status === 'loading' && <p className="field-hint">Φόρτωση βάσης φαρμάκων…</p>}
      {medicines.status === 'error' && (
        <p className="field-hint">
          Η βάση φαρμάκων δεν φορτώθηκε.{' '}
          <button type="button" className="text-button" onClick={medicines.retry}>
            Δοκιμάστε ξανά
          </button>
        </p>
      )}

      {(medicines.status === 'ready' || results.length > 0) && (
        <>
          {searching ? (
            <p className="field-hint" role="status">
              {results.length === 0
                ? 'Δεν βρέθηκε φάρμακο.'
                : `${results.length} ${results.length === 1 ? 'αποτέλεσμα' : 'αποτελέσματα'}`}
            </p>
          ) : (
            <h2 className="med-list__heading">
              {medicines.status === 'ready' ? allMedicinesHeading(all.length) : 'Διαθέσιμα φάρμακα'}
            </h2>
          )}
          <ul className="med-list">
            {results.map((medicine) => (
              <li key={medicine.id}>
                <button
                  type="button"
                  className="med-option"
                  data-voice-id={`result-${medicine.id}`}
                  data-voice-label={medicine.brand}
                  onClick={() => choose(medicine)}
                >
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

interface SelectedMedicineProps {
  selection: Selection
  /** Change form/strength. */
  onChange: (selection: Selection) => void
  /** False when the screen shows the name itself (the add screen's title); focus then stays with the screen. */
  showName?: boolean
}

/** The identified medicine, with its form and strength to confirm. */
export function SelectedMedicine({ selection, onChange, showName = true }: SelectedMedicineProps) {
  const { medicine, pkg, via } = selection
  const options = packageOptions(medicine)
  const current = options.find((option) => sameOption(option, pkg)) ?? options[0]
  const selectId = useId()

  // Land screen-reader and keyboard focus on the medicine that was found.
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [medicine.id])

  return (
    <div className="selected-med">
      {via === 'barcode' && (
        <p className="selected-med__found">
          Βρέθηκε από το barcode. Ελέγξτε ότι ταιριάζει με τη συσκευασία σας.
        </p>
      )}
      {showName && (
        <h2 ref={headingRef} tabIndex={-1} className="selected-med__name">
          {medicine.brand}
        </h2>
      )}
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
              if (next) onChange({ medicine, pkg: next, via })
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
    </div>
  )
}
