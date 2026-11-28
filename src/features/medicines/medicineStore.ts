import { useEffect, useState } from 'react'
import { leafletDemoMedicines } from '../guidance/leafletDemo'
import type { MedicineDb } from './types'

export const DATA_URL = `${import.meta.env.BASE_URL}data/medicines/`

/** Source of the medicine data, credited on every card (CC BY 4.0). */
export const SOURCE_URL = 'https://github.com/lighteternal/drugbase-gr'

let loaded: MedicineDb | null = null
let pending: Promise<MedicineDb> | null = null

/** Fetches medicines.json once per session; later calls share the result. */
export function loadMedicines(): Promise<MedicineDb> {
  if (loaded) return Promise.resolve(loaded)
  pending ??= fetch(`${DATA_URL}medicines.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json() as Promise<MedicineDb>
    })
    .then((db) => {
      const barcodes = new Set(db.medicines.flatMap((medicine) => medicine.packages.map((pkg) => pkg.barcode)))
      const demos = leafletDemoMedicines.filter((medicine) => !barcodes.has(medicine.packages[0].barcode))
      const medicines = [...db.medicines, ...demos]
      loaded = { ...db, medicines, count: medicines.length }
      return loaded
    })
    .catch((error: unknown) => {
      pending = null // allow a retry
      throw error
    })
  return pending
}

export type MedicinesState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; db: MedicineDb }

export function useMedicines(): MedicinesState {
  const [db, setDb] = useState<MedicineDb | null>(loaded)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (db) return
    let cancelled = false
    loadMedicines().then(
      (result) => !cancelled && setDb(result),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [db, attempt])

  if (db) return { status: 'ready', db }
  if (failed)
    return {
      status: 'error',
      retry: () => {
        setFailed(false)
        setAttempt((n) => n + 1)
      },
    }
  return { status: 'loading' }
}
