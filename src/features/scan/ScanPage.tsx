import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { findLeafletDemo } from '../guidance/leafletDemo'
import { useMicListening } from '../agent/micStatus'
import { findByBarcode, normalizeBarcode } from '../medicines/barcode'
import { useMedicines } from '../medicines/medicineStore'
import type { MedicineDb, Selection } from '../medicines/types'
import { getDetector } from './barcodeDetector'
import { ENABLE_CAMERA, SCAN_HINT, SEARCH_LABEL } from './scanText'
import { useCamera } from './useCamera'
import { CAMERA_REASONS } from '../agent/addByName'
import { trace } from '../../lib/debugTrace'
import { useSettings } from '../settings/settingsStore'
import './scan.css'

/** Time between decode attempts on the live camera. */
const SCAN_INTERVAL_MS = 200


interface ScanPageProps {
  /** True while this page is on screen: the camera runs only then. */
  active: boolean
  /** A barcode matched a package in the database. */
  onFound: (selection: Selection) => void
  /** Switch to finding the medicine by name (typed or spoken). */
  onSearchInstead: () => void
  /** Optional: the camera can't be used (no camera, permission refused, error), with the reason in Greek. */
  onCameraFailed?: (reason: string) => void
}

/**
 * Identifies a medicine from the barcode on its box (EAN-13, Greek codes
 * start with 280) and looks it up in the database. Minimal: the camera
 * area with its guide, then "ή", then search by name or voice. Without
 * camera access, only "Ενεργοποίηση κάμερας" is shown in the camera area.
 */
export function ScanPage({ active, onFound, onSearchInstead, onCameraFailed }: ScanPageProps) {
  const medicines = useMedicines()
  const { vibrate } = useSettings()
  const listening = useMicListening()
  const db = medicines.status === 'ready' ? medicines.db : null
  const { videoRef, state, retry } = useCamera(active)
  const [notice, setNotice] = useState('')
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
      () => !stopped && setNotice('Ο αναγνώστης barcode δεν φορτώθηκε.'),
    )
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [state, db, videoRef])

  const cameraFailed = state === 'denied' || state === 'unavailable' || state === 'error'
  const reportCameraFailed = useEffectEvent(() => onCameraFailed?.(CAMERA_REASONS[state] ?? CAMERA_REASONS.error))
  useEffect(() => {
    if (cameraFailed) reportCameraFailed()
  }, [cameraFailed])
  // Debug trace (?debug=1): the camera's start result and errors.
  useEffect(() => {
    trace.record('camera: state', state)
  }, [state])

  const status =
    medicines.status === 'loading'
      ? 'Φόρτωση βάσης φαρμάκων…'
      : medicines.status === 'error'
        ? 'Η βάση φαρμάκων δεν φορτώθηκε.'
        : notice

  return (
    <div className="scan">
      <section className={`scan__camera scan__camera--${state}`} role="region" aria-label="Περιοχή σάρωσης κάμερας">
        <video ref={videoRef} className="scan__video" playsInline muted autoPlay aria-hidden="true" />

        {listening && (
          <span className="scan__listening" role="status">
            <span className="scan__listening-dot" aria-hidden="true" />
            Ακούω
          </span>
        )}

        {cameraFailed ? (
          // No camera access: only this button, nothing else.
          <button type="button" className="scan__enable" data-voice-id="enable-camera" data-voice-label={ENABLE_CAMERA} onClick={retry}>
            {ENABLE_CAMERA}
          </button>
        ) : (
          <>
            <span className="scan__corner scan__corner--tl" aria-hidden="true" />
            <span className="scan__corner scan__corner--tr" aria-hidden="true" />
            <span className="scan__corner scan__corner--bl" aria-hidden="true" />
            <span className="scan__corner scan__corner--br" aria-hidden="true" />
            <div className="scan__center">
              {state !== 'live' && <Icon name="camera" size={56} />}
              <p className="scan__hint">{SCAN_HINT}</p>
            </div>
            {status && (
              <p className="scan__notice" role="status">
                {status}
              </p>
            )}
            {medicines.status === 'error' && (
              <button type="button" className="scan__enable scan__enable--small" onClick={medicines.retry}>
                Δοκιμάστε ξανά
              </button>
            )}
          </>
        )}
      </section>

      <div className="scan__or" role="separator" aria-label="ή">
        <span className="scan__or-line" aria-hidden="true" />
        <span className="scan__or-text" aria-hidden="true">
          ή
        </span>
        <span className="scan__or-line" aria-hidden="true" />
      </div>

      <button
        type="button"
        className="scan__search"
        aria-label="Αναζήτηση φαρμάκου με πληκτρολόγηση ή φωνή"
        data-voice-id="search-by-name"
        data-voice-label={SEARCH_LABEL}
        onClick={onSearchInstead}
      >
        <Icon name="mic" size={26} />
        {SEARCH_LABEL}
      </button>
    </div>
  )
}
