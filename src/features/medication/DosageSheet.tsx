import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { updateSavedMedicine, type SavedMedicine } from '../myMedicines/savedMedicinesStore'
import { DosageEditor } from './DosageEditor'
import { regimenDetails } from './regimen'
import './dosage.css'

const SAVED_TOAST = 'Η δοσολογία αποθηκεύτηκε'

/**
 * The dosage, secondary on the instructions screen: a handle with an upward
 * chevron opens a bottom sheet with the dosage (view mode) and
 * "Επεξεργασία δοσολογίας" (edit mode, touch only). After saving, a toast
 * confirms and the sheet returns to view mode.
 */
export function DosageSheet({ saved }: { saved: SavedMedicine }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [toast, setToast] = useState('')
  const handleRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()
  const wasOpen = useRef(false)

  // Focus: into the sheet on open and on each mode change, back to the handle on close.
  useEffect(() => {
    if (open) headingRef.current?.focus()
    else if (wasOpen.current) handleRef.current?.focus()
    wasOpen.current = open
  }, [open, editing])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  function close() {
    setOpen(false)
    setEditing(false)
  }

  const details = regimenDetails(saved.regimen)

  return (
    <>
      <button
        ref={handleRef}
        type="button"
        className="dosage-handle"
        data-voice-id="dosage"
        data-voice-label="Δοσολογία"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 15l6-6 6 6" />
        </svg>
        Δοσολογία
      </button>

      {open &&
        createPortal(
          <div className="dosage-sheet__layer">
            <div className="dosage-sheet__backdrop" onClick={close} aria-hidden="true" />
            <section
              className={`dosage-sheet${editing ? ' dosage-sheet--editing' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onKeyDown={(e) => {
                if (e.key === 'Escape') close()
              }}
            >
              <div className="dosage-sheet__grip" aria-hidden="true" />
              <div className="dosage-sheet__head">
                <h2 id={titleId} ref={headingRef} tabIndex={-1} className="dosage-sheet__title">
                  {editing ? 'Επεξεργασία δοσολογίας' : `Δοσολογία · ${saved.medicine.brand}`}
                </h2>
                <button type="button" className="dosage-sheet__close" aria-label="Κλείσιμο" data-voice-id="dosage-close" data-voice-label="Κλείσιμο" onClick={close}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              {editing ? (
                <DosageEditor
                  value={saved.regimen}
                  onSave={(regimen) => {
                    updateSavedMedicine(saved.id, { regimen })
                    setEditing(false)
                    setToast(SAVED_TOAST)
                  }}
                />
              ) : (
                <div className="dosage-sheet__view">
                  {details.length ? (
                    <dl className="dosage-list">
                      {details.map((item) => (
                        <div key={item.id} className="dosage-list__row">
                          <dt>{item.label}</dt>
                          <dd>{item.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="dosage-empty">Δεν έχει οριστεί δοσολογία.</p>
                  )}
                  <button type="button" className="cta-primary" data-voice-id="dosage-edit" data-voice-label="Επεξεργασία δοσολογίας" onClick={() => setEditing(true)}>
                    Επεξεργασία δοσολογίας
                  </button>
                </div>
              )}
              <p className="dosage-toast" role="status" aria-live="polite">
                {toast}
              </p>
            </section>
          </div>,
          document.body,
        )}
    </>
  )
}
