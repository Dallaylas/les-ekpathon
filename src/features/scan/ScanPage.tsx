import { useRef, useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import { handleScanCapture, handleScanDemo, handleScanUpload } from '../../handlers/stubs'
import { useCamera, type CameraState } from './useCamera'
import './scan.css'

const MESSAGES: Record<CameraState, string> = {
  idle: '',
  starting: 'Άνοιγμα κάμερας…',
  live: 'Βάλτε το φύλλο οδηγιών μέσα στο πλαίσιο',
  denied: 'Δεν δόθηκε άδεια για την κάμερα. Επιτρέψτε την από τις ρυθμίσεις του προγράμματος περιήγησης.',
  unavailable: 'Δεν βρέθηκε κάμερα σε αυτή τη συσκευή.',
  error: 'Η κάμερα δεν άνοιξε.',
}

interface ScanPageProps {
  /** True while this page is the one on screen: the camera runs only then. */
  active: boolean
  /** Called after a leaflet is captured, uploaded or the demo is picked. */
  onDone: () => void
}

/** Left page of home: live camera to photograph the medication leaflet. */
export function ScanPage({ active, onDone }: ScanPageProps) {
  const { videoRef, state, capture, retry } = useCamera(active)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function takePhoto() {
    setBusy(true)
    const image = await capture()
    setBusy(false)
    if (!image) return
    handleScanCapture(image)
    onDone()
  }

  function pickFile(file: File | undefined) {
    if (!file) return
    handleScanUpload(file)
    onDone()
  }

  const failed = state === 'denied' || state === 'unavailable' || state === 'error'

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
          {MESSAGES[state]}
        </p>
        {failed && state !== 'unavailable' && (
          <button type="button" className="scan__retry" onClick={retry}>
            Δοκιμάστε ξανά
          </button>
        )}
      </div>

      <div className="scan__controls">
        <button
          type="button"
          className="scan__alt"
          onClick={() => fileRef.current?.click()}
        >
          <Icon name="upload" size={28} />
          Ανέβασμα
        </button>

        <button
          type="button"
          className="scan__shutter"
          onClick={takePhoto}
          disabled={state !== 'live' || busy}
          aria-label="Λήψη φωτογραφίας"
        />

        <button
          type="button"
          className="scan__alt"
          onClick={() => {
            handleScanDemo()
            onDone()
          }}
        >
          <Icon name="document" size={28} />
          Επίδειξη
        </button>

        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          hidden
          onChange={(e) => {
            pickFile(e.target.files?.[0])
            e.target.value = '' // allow picking the same file again
          }}
        />
      </div>
    </div>
  )
}
