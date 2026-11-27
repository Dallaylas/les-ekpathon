import type { ReactNode } from 'react'
import { SCAN_OPTIONS } from '../../data/placeholders'
import { handleScanCamera, handleScanDemo, handleScanUpload } from '../../handlers/stubs'

const HANDLERS: Record<string, () => void> = {
  camera: handleScanCamera,
  upload: handleScanUpload,
  demo: handleScanDemo,
}

const ICONS: Record<string, ReactNode> = {
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />,
  demo: (
    <>
      <path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M14 3v4h4M8 12h8M8 16h6" />
    </>
  ),
}

export function ScanOptions() {
  return (
    <div className="scan-options">
      {SCAN_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className="scan-option"
          onClick={HANDLERS[option.id]}
        >
          <svg
            className="scan-option__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {ICONS[option.id]}
          </svg>
          <span className="scan-option__label">{option.label}</span>
          <span className="scan-option__description">{option.description}</span>
        </button>
      ))}
    </div>
  )
}
