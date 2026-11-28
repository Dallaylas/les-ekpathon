import type { ReactNode, Ref } from 'react'

interface WaveHeaderProps {
  title: string
  /** Shows a chevron back button. */
  onBack?: () => void
  /** What going back does, e.g. "Πίσω στην αρχική". */
  backLabel?: string
  /** Controls at the right end, e.g. the Profile button. */
  actions?: ReactNode
  /** Larger title (Home). */
  large?: boolean
  headingRef?: Ref<HTMLHeadingElement>
}

/** Header with soft green waves and an accent line (no flat bar, no grey divider). */
export function WaveHeader({ title, onBack, backLabel = 'Πίσω', actions, large = false, headingRef }: WaveHeaderProps) {
  return (
    <header className={`wave-header${large ? ' wave-header--large' : ''}`}>
      <svg className="wave-header__bg" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#EBF6E2" d="M0 0h400v80c-60 20-120 22-200 6S60 62 0 84z" />
        <path fill="#DCEFD0" d="M0 0h400v56c-70 18-140 18-210 4S70 42 0 62z" />
        <path fill="none" stroke="#8CC665" strokeWidth="2.5" d="M0 84c60-22 120-14 200 2s140 14 200-6" />
      </svg>
      {onBack && (
        <button type="button" className="wave-header__back" onClick={onBack} aria-label={backLabel} data-voice-id="back" data-voice-label="Πίσω">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      <h1 ref={headingRef} tabIndex={-1} className="wave-header__title">
        {title}
      </h1>
      {actions && <div className="wave-header__actions">{actions}</div>}
    </header>
  )
}
