import { useId } from 'react'
import { handleMedicationSearch } from '../../handlers/stubs'

export function MedicationSearch() {
  const inputId = useId()
  return (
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
        onChange={(e) => handleMedicationSearch(e.target.value)}
      />
    </div>
  )
}
