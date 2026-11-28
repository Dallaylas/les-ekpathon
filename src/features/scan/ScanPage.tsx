import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../../components/ui/Icon'
import { findLeafletDemo, leafletDemoMedicines } from '../guidance/leafletDemo'
import { findByBarcode, normalizeBarcode } from '../medicines/barcode'
import { useMedicines } from '../medicines/medicineStore'
import type { MedicineDb, Selection } from '../medicines/types'
import { detectInFile, getDetector } from './barcodeDetector'
import { useCamera, type CameraState } from './useCamera'
import { useSettings } from '../settings/settingsStore'
import './scan.css'

/** Time between decode attempts on the live camera. */
const SCAN_INTERVAL_MS = 200

const CAMERA_MESSAGES: Record<CameraState, string> = {
  idle: '',
  starting: 'Άνοιγμα κάμερας…',
  live: 'Στρέψτε την κάμερα στο barcode της συσκευασίας',
  denied: 'Δεν δόθηκε άδεια για την κάμερα. Επιτρέψτε την από τις ρυθμίσεις του προγράμματος περιήγησης, ή πληκτρολογήστε τον κωδικό.',
  unavailable: 'Δεν βρέθηκε κάμερα. Πληκτρολογήστε τον κωδικό κάτω από το barcode.',
  error: 'Η κάμερα δεν άνοιξε.',
}

interface ScanPageProps {
  /** True while this page is on screen: the camera runs only then. */
  active: boolean
  /** A barcode matched a package in the database. */
  onFound: (selection: Selection) => void
  /** Switch to finding the medicine by name. */
  onSearchInstead: () => void
  /** Optional: the camera can't be used (no camera, permission refused, error). */
  onCameraFailed?: () => void
}

/**
 * First step of adding a medicine: identifies it from the barcode on its box
 * (EAN-13, Greek codes start with 280) and looks it up in the database.
 * It does not read the leaflet: the card's text comes from the database.
 */
export function ScanPage({ active, onFound, onSearchInstead, onCameraFailed }: ScanPageProps) {
  const medicines = useMedicines()
  const { vibrate } = useSettings()
  const db = medicines.status === 'ready' ? medicines.db : null
  const { videoRef, state, retry } = useCamera(active)
  const [notice, setNotice] = useState('')
  const [readerFailed, setReaderFailed] = useState(false)
  const lastUnknown = useRef('')

  /** Looks a code up; reports unknown codes once. Returns true when found. */
  function handleCode(raw: string, database: MedicineDb | null): boolean {
    const code = normalizeBarcode(raw)
    const match = (database && findByBarcode(database, raw)) ?? findLeafletDemo(code)
    if (match) {
      lastUnknown.current = ''
      setNotice('')
      if (vibrate) navigator.vibrate?.(60)
      onFound(match)
      return true
    }
    const displayedCode = code ?? raw
    if (database && displayedCode !== lastUnknown.current) {
      lastUnknown.current = displayedCode
      setNotice(`Ο κωδικός ${displayedCode} δεν υπάρχει στη βάση φαρμάκων της εφαρμογής.`)
    }
    return false
  }
  // The scan loop always calls the latest handleCode without restarting.
  const onDetected = useEffectEvent(handleCode)

  // Live scanning: decode a frame every SCAN_INTERVAL_MS while the camera is live.
  useEffect(() => {
    if (state !== 'live' || !db) return
    let stopped = false
    let timer: number | undefined

    getDetector().then(
      (detector) => {
        const tick = async () => {
          if (stopped) return
          const video = videoRef.current
          if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            try {
              const codes = await detector.detect(video)
              if (stopped) return
              if (codes.some((c) => onDetected(c.rawValue, db))) return
            } catch {
              // a frame that fails to decode: try the next one
            }
          }
          timer = window.setTimeout(tick, SCAN_INTERVAL_MS)
        }
        tick()
      },
      () => !stopped && setReaderFailed(true),
    )
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [state, db, videoRef])

  // --- Photo of the barcode ---
  const fileRef = useRef<HTMLInputElement>(null)
  async function readPhoto(file: File | undefined) {
    if (!file || !db) return
    setNotice('Ανάγνωση φωτογραφίας…')
    try {
      const codes = await detectInFile(file)
      if (codes.length === 0) {
        setNotice('Δεν βρέθηκε barcode στη φωτογραφία. Δοκιμάστε πιο κοντά και με καλό φως.')
        return
      }
      lastUnknown.current = ''
      if (!codes.some((code) => handleCode(code, db))) return
    } catch {
      setNotice('Η φωτογραφία δεν διαβάστηκε.')
    }
  }

  // --- Typed code ---
  const inputId = useId()
  const [typed, setTyped] = useState('')
  function submitTyped(event: FormEvent) {
    event.preventDefault()
    if (!typed.trim()) return
    lastUnknown.current = ''
    if (handleCode(typed, db)) setTyped('')
  }

  // Use the bundled leaflet demo first so the sample works without the catalog.
  const sample = leafletDemoMedicines[0]
  const sampleBarcode = sample?.packages[0]?.barcode ??
    db?.medicines.flatMap((medicine) => medicine.packages).find((pkg) => pkg.barcode)?.barcode
  function tryDemo() {
    if (sampleBarcode) handleCode(sampleBarcode, db)
  }

  const cameraFailed = state === 'denied' || state === 'unavailable' || state === 'error'
  const reportCameraFailed = useEffectEvent(() => onCameraFailed?.())
  useEffect(() => {
    if (cameraFailed) reportCameraFailed()
  }, [cameraFailed])
  const message =
    medicines.status === 'loading'
      ? 'Φόρτωση βάσης φαρμάκων…'
      : medicines.status === 'error'
        ? 'Η βάση φαρμάκων δεν φορτώθηκε.'
        : notice ||
          (readerFailed ? 'Ο αναγνώστης barcode δεν φορτώθηκε. Πληκτρολογήστε τον κωδικό.' : '') ||
          CAMERA_MESSAGES[state]

  return (
    <div className="scan">
      <div className="scan__viewfinder">
        <video
          ref={videoRef}
          className="scan__video"
          playsInline
          muted
          autoPlay
          aria-hidden="true"
        />
        <div className="scan__frame" aria-hidden="true" />
        <p className="scan__message" role="status">
          {message}
        </p>
        {medicines.status === 'error' && (
          <button type="button" className="scan__retry" onClick={medicines.retry}>
            Δοκιμάστε ξανά
          </button>
        )}
        {cameraFailed && state !== 'unavailable' && (
          <button type="button" className="scan__retry" onClick={retry}>
            Άνοιγμα κάμερας ξανά
          </button>
        )}
      </div>

      <div className="scan__panel">
        <button type="button" className="btn btn--primary btn--block" onClick={onSearchInstead}>
          <Icon name="search" size={24} />
          Αναζήτηση με όνομα αντί για σάρωση
        </button>

        <form className="scan__manual" onSubmit={submitTyped}>
          <label className="scan__manual-label" htmlFor={inputId}>
            Ή πληκτρολογήστε τον αριθμό κάτω από το barcode
          </label>
          <div className="scan__manual-row">
            <input
              id={inputId}
              className="input scan__manual-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="π.χ. 2800232801011"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
            <button type="submit" className="btn btn--secondary" disabled={!typed.trim()}>
              Εύρεση
            </button>
          </div>
        </form>

        <div className="scan__alts">
          <button
            type="button"
            className="scan__alt"
            disabled={!db}
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="upload" size={24} />
            Φωτογραφία barcode
          </button>
          <button type="button" className="scan__alt" disabled={!sampleBarcode} onClick={tryDemo}>
            <Icon name="document" size={24} />
            {sample ? `Δοκιμή με ${sample.brand}` : 'Δοκιμή με δείγμα'}
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void readPhoto(e.target.files?.[0])
            e.target.value = '' // allow the same photo again
          }}
        />
      </div>
    </div>
  )
}
